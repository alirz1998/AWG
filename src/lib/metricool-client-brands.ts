/** AWG-eigene interne Metricool-Brand für Staff-Tests. */
export const AWG_INTERNAL_METRICOOL_BLOG_ID = '4012170'

/**
 * Externe Kunden-Brands in Metricool. Nur `true` schaltet sie frei.
 * Unsetzt oder jeder andere Wert bleibt aus, bis die Metricool-Freigabe da ist.
 */
export function metricoolClientBrandsEnabled(): boolean {
  return process.env.METRICOOL_CLIENT_BRANDS_ENABLED === 'true'
}

export function isAwgInternalMetricoolBrand(blogId: string | null | undefined): boolean {
  return (blogId?.trim() ?? '') === AWG_INTERNAL_METRICOOL_BLOG_ID
}

/** Server-seitiger Abruf: bei ausgeschaltetem Flag nur die interne AWG-Brand. */
export function metricoolBrandFetchAllowed(blogId: string | null | undefined): boolean {
  if (metricoolClientBrandsEnabled()) return Boolean(blogId?.trim())
  return isAwgInternalMetricoolBrand(blogId)
}
