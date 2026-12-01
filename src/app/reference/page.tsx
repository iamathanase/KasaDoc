import type { Metadata } from "next";
import { ClinicalReferenceHub } from "@/components/clinical/ClinicalReferenceHub";

export const metadata: Metadata = {
  title: "Clinical Reference Hub — KasaDoc",
  description:
    "Live drug monographs, ICD-10-CM codes, peer-reviewed clinical evidence, FDA recalls, and discharge translation.",
};

export default function ReferencePage() {
  return <ClinicalReferenceHub />;
}
