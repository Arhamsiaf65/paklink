import type { ReactNode } from "react";
import { AdminLayout } from "@/components/AdminLayout";

/**
 * One shell for every signed-in admin page. Living in a layout, it stays mounted across navigation, so moving between
 * pages only swaps the content area; the sidebar and header never unmount or jump.
 */
export default function AdminSectionLayout({ children }: { children: ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}
