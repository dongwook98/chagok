import { notFound } from "next/navigation";

import { DesignShowcase } from "./_components/DesignShowcase";

export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DesignShowcase />;
}
