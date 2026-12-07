/**
 * Static knowledge about well-known data types and FDO profiles.
 * Adding an entry here is the cheapest way to teach FAIR-DOscope about a type:
 * give it a name, an icon (a key of `ICONS` in `src/components/icons.ts`) and
 * the key of a value renderer (see `src/renderers/index.tsx`).
 */
export interface KnownType {
  name: string;
  icon: string;
  renderer: string;
}

export interface KnownProfile {
  name: string;
  color: string;
}

export interface KnownValue {
  name: string;
}

export const FDO_PROFILE_KEY = "21.T11148/076759916209e5d62bd5";
export const DOIP_SERVICE_KEY = "0.TYPE/DOIPService";
export const DEFAULT_PROFILE_COLOR = "#e5484d";

const t = (name: string, icon: string, renderer: string): KnownType => ({ name, icon, renderer });

export const knownTypes: Record<string, KnownType> = {
  // Helmholtz KIP
  [FDO_PROFILE_KEY]: t("kernelInformationProfile", "profile", "profile"),
  "21.T11148/397d831aa3a9d18eb52c": t("dateModified", "dateModified", "date"),
  "21.T11148/dcd4e99d26a00b8132f8": t("accessProtocol", "protocol", "text"),
  "21.T11148/82e2503c49209e987740": t("checksum", "checksum", "object"),
  "21.T11148/29f92bd203dd3eaa5a1f": t("dateCreated", "dateCreated", "date"),
  "21.T11148/b8457812905b83046284": t("digitalObjectLocation", "location", "url"),
  "21.T11148/c692273deb2772da307f": t("version", "version", "text"),
  "21.T11148/1c699a5d1b4ad3ba4956": t("digitalObjectType", "objectType", "handle"),
  "21.T11148/2f314c8fe5fb6a0063a8": t("licenseUrl", "license", "license"),
  "21.T11148/1a73af9e7ae00182733b": t("contact", "contact", "url"),
  "21.T11148/b415e16fbe4ca40f2270": t("topic", "tag", "url"),

  // Helmholtz KIP relational attributes
  "21.T11148/d0773859091aeb451528": t("hasMetadata", "hasMetadata", "handle"),
  "21.T11148/4fe7cde52629b61e3b82": t("isMetadataFor", "isMetadataFor", "handle"),
  "21.T11148/c6e4c19f294ee6f41b1e": t("wasDerivedFrom", "relation", "handle"),
  "21.T11148/c085f1292d7d4a338d96": t("wasGeneratedBy", "relation", "handle"),
  "21.T11148/ab53242825e85a0a7f76": t("specializationOf", "relation", "handle"),
  "21.T11148/2a1cad55473b20407c78": t("wasRevisionOf", "relation", "handle"),
  "21.T11148/a753134738da82809fc1": t("hadPrimarySource", "relation", "handle"),
  "21.T11148/beaeecebec408908de35": t("wasQuotedFrom", "relation", "handle"),
  "21.T11148/432132bdbd946b2baf2b": t("alternateOf", "relation", "handle"),
  "21.T11148/af11e18f83466642c47d": t("provenanceGraph", "relation", "handle"),

  // AI
  "21.T11148/59071da0d09ae46f1126": t("label", "tag", "url"),
  "21.T11148/bca3915764ce207253f5": t("imageMIMEType", "image", "text"),
  "21.T11148/49330041ca5fddf9af92": t("schemaLocation", "schema", "url"),
  "21.T11148/aafd5fb4c7222e2d950a": t("dateCreated", "dateCreated", "date"),

  // BIO
  pid: t("pid", "fingerprint", "url"),
  pidIssuer: t("pidIssuer", "contact", "object"),
  pidKernelMetadataLicense: t("pidKernelMetadataLicense", "license", "license"),
  digitalObjectType: t("digitalObjectType", "objectType", "object"),
  digitalObjectSubtype: t("digitalObjectSubtype", "objectType", "object"),

  // Handle system built-ins
  URL: t("URL", "location", "url"),
  HS_ADMIN: t("HS_ADMIN", "admin", "json"),
};

export const knownProfiles: Record<string, KnownProfile> = {
  "21.T11148/b9b76f887845e32d29f7": { name: "HelmholtzKIP", color: "#141E6A" },
  "21.T11148/828b74888f3774d97f73": { name: "HelmholtzKIP for Annotation", color: "#306BAC" },
  "21.T11148/863d938d632b53d62d52": { name: "HelmholtzKIP for Multitype", color: "#6F9CEB" },
  "21.T11148/0e76292794888d4f1fa7": { name: "Raster Graphic Image Type KIP", color: "#73956F" },
  "21.T11148/91cc47c47bbd1eb8b943": { name: "json-file", color: "#7BAE7F" },
  "21.T11148/2c3cafa4db3f3e1e51b3": { name: "Schema-based Metadata Type Profile", color: "#95D7AE" },
};

export const knownValues: Record<string, KnownValue> = {
  "21.T11148/1a1e620666cb1713acde": { name: "ScanningElectronMicroscopy"},
  "21.T11981/fac82546-f933-4fc9-9a0c-bcd72b33b90f": { name: "Raster Graphic Image"},
  "21.11152/de2d965b-8941-46f1-b0f0-94e2ca41c18c": { name: "Schema-based Metadata"},
  "21.T11148/ca9fd0b2414177b79ac2": { name: "application/json"},
  "21.T11148/010acb220a9c2c8c0ee6": { name: "text/html"}
};

export function profileName(pid: string | undefined): string {
  if (!pid) return "unknown";
  return knownProfiles[pid]?.name ?? pid;
}

export function profileColor(pid: string | undefined): string {
  return (pid && knownProfiles[pid]?.color) || DEFAULT_PROFILE_COLOR;
}
