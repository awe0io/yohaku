import type { BlockInfo } from './anchor-utils'
import type { RangeAnchor } from './types'

interface ResolvedAnchor {
  blockIndex: number
  endOffset: number
  similarity?: number
  startOffset: number
  status: 'exact' | 'fuzzy' | 'block-fallback'
}

/**
 * Myers (1999) bit-parallel semi-global edit distance.
 * Computes, for every end index `e` in `1..text.length`,
 * `minDist[e - 1] = min_{0 <= s <= e} levenshtein(text.slice(s, e), quote)`.
 *
 * Runs in O(text.length) BigInt bit-ops for quoteLen <= 200.
 */
function computeSemiGlobalMinDist(text: string, quote: string): Int32Array {
  const m = quote.length
  const n = text.length
  const minDist = new Int32Array(n)

  const peqAscii = new Array<bigint>(128).fill(0n)
  let peqNonAscii: Map<number, bigint> | null = null

  for (let i = 0; i < m; i++) {
    const bit = 1n << BigInt(i)
    const c = quote.charCodeAt(i)
    if (c < 128) {
      peqAscii[c] = peqAscii[c]! | bit
    } else {
      if (!peqNonAscii) peqNonAscii = new Map()
      peqNonAscii.set(c, (peqNonAscii.get(c) ?? 0n) | bit)
    }
  }

  const mask = (1n << BigInt(m)) - 1n
  const highBit = 1n << BigInt(m - 1)
  let pv = mask
  let mv = 0n
  let score = m

  for (let j = 0; j < n; j++) {
    const c = text.charCodeAt(j)
    const eq = c < 128 ? peqAscii[c]! : (peqNonAscii?.get(c) ?? 0n)
    const xv = eq | mv
    const xh = (((eq & pv) + pv) ^ pv) | eq
    let ph = (mv | ~(xh | pv)) & mask
    let mh = pv & xh

    if ((ph & highBit) !== 0n) score++
    else if ((mh & highBit) !== 0n) score--

    minDist[j] = score

    // Semi-global boundary: D[0, j] = 0 => horizontal delta at row 0 is 0 (no `| 1n`)
    ph = (ph << 1n) & mask
    mh = (mh << 1n) & mask
    pv = (mh | ~(xv | ph)) & mask
    mv = ph & xv
  }

  return minDist
}

function contextScore(
  text: string,
  matchStart: number,
  matchEnd: number,
  prefix: string,
  suffix: string,
): number {
  let score = 0

  if (prefix.length > 0) {
    const len = Math.min(matchStart, prefix.length)
    let matched = 0
    for (let i = 0; i < len; i++) {
      if (
        text.charCodeAt(matchStart - 1 - i) ===
        prefix.charCodeAt(prefix.length - 1 - i)
      ) {
        matched++
      } else {
        break
      }
    }
    score += matched / prefix.length
  }

  if (suffix.length > 0) {
    const len = Math.min(text.length - matchEnd, suffix.length)
    let matched = 0
    for (let i = 0; i < len; i++) {
      if (text.charCodeAt(matchEnd + i) === suffix.charCodeAt(i)) {
        matched++
      } else {
        break
      }
    }
    score += matched / suffix.length
  }

  const parts = (prefix.length > 0 ? 1 : 0) + (suffix.length > 0 ? 1 : 0)
  return parts > 0 ? score / parts : 0
}

interface FuzzyMatch {
  endOffset: number
  similarity: number
  startOffset: number
}

function findBestFuzzyMatch(
  text: string,
  quote: string,
  prefix: string,
  suffix: string,
): FuzzyMatch | null {
  const quoteLen = quote.length
  if (quoteLen === 0 || text.length === 0) return null

  if (text.length > 5000 || quoteLen > 200) return null

  const minWindow = Math.max(1, Math.floor(quoteLen * 0.6))
  const maxWindow = Math.min(text.length, Math.ceil(quoteLen * 1.4))
  if (minWindow > maxWindow) return null

  // Stage 1: Exact semi-global minimum edit distance ending at every `end` in O(text.length)
  const minDistAt = computeSemiGlobalMinDist(text, quote)

  // Collect only end positions that can possibly yield similarity >= 0.6
  const candidates: number[] = []
  for (let end = minWindow; end <= text.length; end++) {
    const maxW = end < maxWindow ? end : maxWindow
    const denomBound = maxW > quoteLen ? maxW : quoteLen
    const d = minDistAt[end - 1]!
    if (1 - d / denomBound >= 0.6) {
      candidates.push(end)
    }
  }

  if (candidates.length === 0) return null

  // Best-first order: evaluate tightest semi-global matches first so branch-and-bound prunes the rest
  candidates.sort((a, b) => {
    const maxWa = a < maxWindow ? a : maxWindow
    const maxWb = b < maxWindow ? b : maxWindow
    const ubA = 1 - minDistAt[a - 1]! / (maxWa > quoteLen ? maxWa : quoteLen)
    const ubB = 1 - minDistAt[b - 1]! / (maxWb > quoteLen ? maxWb : quoteLen)
    return ubB - ubA || a - b
  })

  const revQuote = new Uint16Array(quoteLen)
  for (let i = 0; i < quoteLen; i++) {
    revQuote[i] = quote.charCodeAt(quoteLen - 1 - i)
  }
  const dpRow = new Int32Array(quoteLen + 1)

  let best: FuzzyMatch | null = null
  let bestCombined = -1

  // Stage 2: For each surviving `end`, ONE reverse DP computes exact distances for all wSize in [minWindow, maxW]
  for (let ci = 0; ci < candidates.length; ci++) {
    const end = candidates[ci]!
    const maxW = end < maxWindow ? end : maxWindow
    const denomBound = maxW > quoteLen ? maxW : quoteLen
    const maxSimUpperBound = 1 - minDistAt[end - 1]! / denomBound

    // Upper bound on combined score at this `end` (since contextScore <= 1)
    if (best && maxSimUpperBound * 0.7 + 0.3 < bestCombined - 1e-12) {
      break
    }

    const minSimNeeded = best
      ? Math.max(0.6, (bestCombined - 0.3) / 0.7 - 1e-12)
      : 0.6
    const maxAllowedDist = Math.floor(denomBound * (1 - minSimNeeded) + 1e-9)

    for (let j = 0; j <= quoteLen; j++) dpRow[j] = j

    for (let w = 1; w <= maxW; w++) {
      let prev = dpRow[0]!
      dpRow[0] = w
      let rowMin = w
      const ch = text.charCodeAt(end - w)

      for (let j = 1; j <= quoteLen; j++) {
        const above = dpRow[j]!
        const left = dpRow[j - 1]!
        let val: number
        if (ch === revQuote[j - 1]) {
          val = prev
        } else {
          let minVal = prev
          if (above < minVal) minVal = above
          if (left < minVal) minVal = left
          val = minVal + 1
        }
        prev = above
        dpRow[j] = val
        if (val < rowMin) rowMin = val
      }

      if (rowMin > maxAllowedDist) break

      if (w >= minWindow) {
        const dist = dpRow[quoteLen]!
        const maxLen = w > quoteLen ? w : quoteLen
        const sim = 1 - dist / maxLen
        if (sim >= 0.6) {
          const start = end - w
          const ctx = contextScore(text, start, end, prefix, suffix)
          const combined = sim * 0.7 + ctx * 0.3
          if (
            !best ||
            combined > bestCombined + 1e-12 ||
            (Math.abs(combined - bestCombined) <= 1e-12 &&
              (w < best.endOffset - best.startOffset ||
                (w === best.endOffset - best.startOffset &&
                  start < best.startOffset)))
          ) {
            best = {
              startOffset: start,
              endOffset: end,
              similarity: sim,
            }
            bestCombined = combined
          }
        }
      }
    }
  }

  return best
}

function findBlock(
  anchor: RangeAnchor,
  blockInfos: BlockInfo[],
): { block: BlockInfo; index: number } | null {
  for (let i = 0; i < blockInfos.length; i++) {
    const b = blockInfos[i]!
    if (b.blockId === anchor.blockId) return { block: b, index: i }
  }
  return null
}

export function resolveRangeAnchor(
  anchor: RangeAnchor,
  blockInfos: BlockInfo[],
): ResolvedAnchor {
  const found = findBlock(anchor, blockInfos)

  if (found) {
    const { block, index } = found

    // Layer 1: Exact match (verify quote text too, since blockFingerprint only hashes prefix+length)
    if (block.fingerprint === anchor.blockFingerprint) {
      const text = block.textContent
      if (
        anchor.startOffset >= 0 &&
        anchor.endOffset <= text.length &&
        anchor.startOffset < anchor.endOffset &&
        (!anchor.quote ||
          text.slice(anchor.startOffset, anchor.endOffset) === anchor.quote)
      ) {
        return {
          status: 'exact',
          startOffset: anchor.startOffset,
          endOffset: anchor.endOffset,
          blockIndex: index,
        }
      }
    }

    // Layer 2: Quote substring
    const text = block.textContent
    const { quote, prefix, suffix } = anchor

    if (quote) {
      const firstIdx = text.indexOf(quote)
      if (firstIdx !== -1) {
        const secondIdx = text.indexOf(quote, firstIdx + 1)
        if (secondIdx === -1) {
          return {
            status: 'fuzzy',
            startOffset: firstIdx,
            endOffset: firstIdx + quote.length,
            blockIndex: index,
            similarity: 1,
          }
        }

        // Multiple matches, disambiguate with context
        let bestStart = firstIdx
        let bestScore = contextScore(
          text,
          firstIdx,
          firstIdx + quote.length,
          prefix,
          suffix,
        )

        let pos = secondIdx
        while (pos !== -1) {
          const score = contextScore(
            text,
            pos,
            pos + quote.length,
            prefix,
            suffix,
          )
          if (score > bestScore) {
            bestScore = score
            bestStart = pos
          }
          pos = text.indexOf(quote, pos + 1)
        }

        return {
          status: 'fuzzy',
          startOffset: bestStart,
          endOffset: bestStart + quote.length,
          blockIndex: index,
          similarity: 1,
        }
      }
    }

    // Layer 3: Levenshtein fuzzy
    if (quote) {
      const fuzzy = findBestFuzzyMatch(text, quote, prefix, suffix)
      if (fuzzy) {
        return {
          status: 'fuzzy',
          startOffset: fuzzy.startOffset,
          endOffset: fuzzy.endOffset,
          blockIndex: index,
          similarity: fuzzy.similarity,
        }
      }
    }

    // Layer 4: Block fallback
    return {
      status: 'block-fallback',
      startOffset: 0,
      endOffset: 0,
      blockIndex: index,
    }
  }

  // No block found by ID, try all blocks
  const { quote, prefix, suffix } = anchor

  if (quote) {
    // Try substring across all blocks
    for (let i = 0; i < blockInfos.length; i++) {
      const block = blockInfos[i]!
      const text = block.textContent
      const idx = text.indexOf(quote)
      if (idx !== -1) {
        return {
          status: 'fuzzy',
          startOffset: idx,
          endOffset: idx + quote.length,
          blockIndex: i,
          similarity: 1,
        }
      }
    }

    // Try fuzzy across all blocks
    let globalBest: (FuzzyMatch & { blockIndex: number }) | null = null
    for (let i = 0; i < blockInfos.length; i++) {
      const block = blockInfos[i]!
      const fuzzy = findBestFuzzyMatch(block.textContent, quote, prefix, suffix)
      if (fuzzy && (!globalBest || fuzzy.similarity > globalBest.similarity)) {
        globalBest = { ...fuzzy, blockIndex: i }
      }
    }

    if (globalBest) {
      return {
        status: 'fuzzy',
        startOffset: globalBest.startOffset,
        endOffset: globalBest.endOffset,
        blockIndex: globalBest.blockIndex,
        similarity: globalBest.similarity,
      }
    }
  }

  return {
    status: 'block-fallback',
    startOffset: 0,
    endOffset: 0,
    blockIndex: -1,
  }
}
