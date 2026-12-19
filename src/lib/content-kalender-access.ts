export const SOCIAL_MEDIA_SERVICE = 'social_media'

export type ContentKalenderProject = {
  service_type: string
  status: string
}

export function hasLinkedMetricoolBrand(blogId: string | null | undefined): boolean {
  return Boolean(blogId?.trim())
}

export function hasActiveSocialMediaProject(projects: ContentKalenderProject[]): boolean {
  return projects.some(
    (project) => project.service_type === SOCIAL_MEDIA_SERVICE && project.status !== 'abgeschlossen',
  )
}

/** Kunden sehen den Content-Kalender nur mit Social-Media-Projekt oder Metricool-Brand. */
export function canAccessContentKalender(input: {
  staffAdmin: boolean
  demoPreview: boolean
  projects: ContentKalenderProject[]
  metricoolBlogIds: Array<string | null | undefined>
}): boolean {
  if (input.staffAdmin || input.demoPreview) return true
  if (input.metricoolBlogIds.some(hasLinkedMetricoolBrand)) return true
  return hasActiveSocialMediaProject(input.projects)
}
