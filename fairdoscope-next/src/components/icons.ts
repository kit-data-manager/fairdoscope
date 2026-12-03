import { createElement } from "react";
import {
  ArrowLeftRight,
  Fingerprint,
  FileCode,
  FileImage,
  FileInput,
  FilePen,
  FilePlus,
  FileWarning,
  Hash,
  Image as ImageIcon,
  Link2,
  MapPin,
  Milestone,
  Scale,
  ShieldCheck,
  Tag,
  TableProperties,
  ContactRound,
  FileOutput,
  type LucideIcon,
} from "lucide-react";

/** Icons available to `known-types.ts`. Unknown keys fall back to `tag`. */
export const ICONS: Record<string, LucideIcon> = {
  profile: TableProperties,
  dateModified: FilePen,
  dateCreated: FilePlus,
  protocol: ArrowLeftRight,
  checksum: Hash,
  location: MapPin,
  version: Milestone,
  objectType: FileImage,
  license: Scale,
  contact: ContactRound,
  tag: Tag,
  hasMetadata: FileInput,
  isMetadataFor: FileOutput,
  relation: Link2,
  image: ImageIcon,
  schema: FileWarning,
  fingerprint: Fingerprint,
  admin: ShieldCheck,
  json: FileCode,
};

export function iconFor(key: string | undefined): LucideIcon {
  return (key && ICONS[key]) || Tag;
}

export function TypeIcon({ name, className }: { name: string | undefined; className?: string }) {
  const Icon = iconFor(name);
  return createElement(Icon, { className, "aria-hidden": true });
}
