import { ContentLoader } from "@/components/ui/content-loader";

/** Shown inside the admin shell while the next page loads; the sidebar and header stay as they are. */
export default function AdminSectionLoading() {
  return <ContentLoader />;
}
