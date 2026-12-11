import { buildNotePath } from './note-route'

export const enum Routes {
  Categories = '/categories',

  Category = '/categories/',
  Friends = '/friends',

  Home = '//',
  Login = '/login',
  Note = '/notes/',
  Notes = '/notes',

  NoteTopic = '/notes/series/',

  NoteTopics = '/notes/series',

  Page = '/',

  PageDeletd = '/common/deleted',
  Post = '/posts/',

  Posts = '/posts',
  Project = '/projects/',

  Projects = '/projects',
  Says = '/says',
  Tag = '/posts/tag',
  Thinking = '/thinking',
  ThinkingItem = '/thinking/',

  Timelime = '/timeline',
}

type Noop = never
type Pagination = {
  size?: number
  page?: number
}

type WithId = {
  id: string | number
}
type HomeParams = Noop
type PostsParams = Pagination & {
  sortBy?: string
  orderBy?: 'desc' | 'asc'
}

type PostParams = {
  category: string
  slug: string
}
type NotesParams = Noop
type NoteParams = WithId & {
  password?: string
  slug?: string | null
  createdAt?: string | Date | null
}
type TimelineParams = {
  type: 'note' | 'post' | 'all'
  selectId?: string
}

type OnlySlug = {
  slug: string
}

type OnlyId = {
  id: string
}

type Tag = { name: string }
type RouteParams<T extends Routes> = T extends Routes.Home
  ? HomeParams
  : T extends Routes.Note
    ? NoteParams
    : T extends Routes.Notes
      ? NotesParams
      : T extends Routes.Posts
        ? PostsParams
        : T extends Routes.Post
          ? PostParams
          : T extends Routes.Timelime
            ? TimelineParams
            : T extends Routes.NoteTopic
              ? OnlySlug
              : T extends Routes.NoteTopics
                ? Noop
                : T extends Routes.Page
                  ? OnlySlug
                  : T extends Routes.Category
                    ? OnlySlug
                    : T extends Routes.Project
                      ? OnlyId
                      : T extends Routes.Tag
                        ? Tag
                        : T extends Routes.ThinkingItem
                          ? OnlyId
                          : {}

const toSearchParams = (params: Record<string, unknown>) => {
  const sp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      sp.set(key, String(value))
    }
  }
  return sp.toString()
}

export function routeBuilder<T extends Routes>(
  route: T,
  params: RouteParams<typeof route>,
) {
  let href: string = route
  switch (route) {
    case Routes.Note: {
      const p = params as NoteParams
      href = buildNotePath({
        nid: p.id,
        slug: p.slug,
        createdAt: p.createdAt,
        password: p.password,
      })
      break
    }
    case Routes.Post: {
      const p = params as PostParams
      href += `${encodeURIComponent(p.category)}/${encodeURIComponent(p.slug)}`
      break
    }
    case Routes.Posts: {
      const qs = toSearchParams(params as Record<string, unknown>)
      if (qs) href += `?${qs}`
      break
    }
    case Routes.Timelime: {
      const qs = toSearchParams(params as Record<string, unknown>)
      if (qs) href += `?${qs}`
      break
    }
    case Routes.NoteTopic:
    case Routes.Category:
    case Routes.Page: {
      const p = params as OnlySlug
      href += p.slug
      break
    }

    case Routes.Home: {
      href = '/'
      break
    }
    case Routes.Tag: {
      const p = params as Tag
      href += `/${encodeURIComponent(p.name)}`
      break
    }
    case Routes.Project: {
      const p = params as OnlyId
      href += p.id
      break
    }
    case Routes.ThinkingItem: {
      const p = params as OnlyId
      href += `${p.id}`
      break
    }
  }
  return href
}
