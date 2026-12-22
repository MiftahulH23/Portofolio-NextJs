import type { Metadata } from "next";
import { WorkshopPreview } from "@/components/workshop/WorkshopPreview";
import { getUi } from "@/content";

/** A private look at the next world: not indexed, not in the sitemap, not linked from anywhere. */
export const metadata: Metadata = {
  title: getUi("en").world.workshop.title,
  alternates: { canonical: "/bengkel" },
  robots: { index: false, follow: false },
};

export default function WorkshopPage() {
  return (
    <main className="relative min-h-dvh overflow-hidden">
      <WorkshopPreview />
    </main>
  );
}
