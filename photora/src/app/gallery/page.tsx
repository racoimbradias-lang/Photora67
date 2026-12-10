import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import Gallery from "@/components/Gallery";

export default async function GalleryPage() {
  if (!(await getCurrentUser())) redirect("/login");
  return <Gallery />;
}
