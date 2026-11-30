import type { Metadata } from "next";
import Link from "next/link";
import { Footer, Header } from "@/components/layout";
import { getCurrentUser } from "@/lib/auth";
import CommunityExperience from "./CommunityExperience";
import styles from "./community.module.css";

export const metadata: Metadata = {
  title: "Community Groups | Healthspan Report",
  robots: { index: false, follow: false },
};

export default async function CommunityPage({
  searchParams,
}: { searchParams: Promise<{ demo?: string }> }) {
  const isDevelopment = process.env.NODE_ENV === "development";
  const demo = isDevelopment && (await searchParams).demo === "1";
  const user = demo ? null : await getCurrentUser();
  const member = user ? { id: user.id, name: "", moderator: user.role === "admin" } : null;

  return <>
    {!demo && <Header />}
    <main className={styles.page}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>Healthspan Report</p>
        <h1>Community Groups</h1>
        <p>Find people with shared interests and join the conversation.</p>
        {isDevelopment && !demo && (
          <Link className={styles.demoLink} href="/community?demo=1">Open meeting demo</Link>
        )}
      </header>
      <CommunityExperience member={member} demo={demo} />
    </main>
    {!demo && <Footer />}
  </>;
}
