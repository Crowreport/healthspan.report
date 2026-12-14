
import type { Metadata } from "next";
import Link from "next/link";

import { Header, Footer } from "@/components/layout";
import { getCurrentUser } from "@/lib/auth";

import CommunityExperience from "../CommunityExperience";
import styles from "../community.module.css";

export const metadata: Metadata = {
  title: "Community Group | Healthspan Report",
  robots: { index: false, follow: false },
};

interface GroupPageProps {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ demo?: string }>;
}

export default async function GroupPage({
  params,
  searchParams,
}: GroupPageProps) {
  const [{ groupId }, query] = await Promise.all([
    params,
    searchParams,
  ]);

  const demo =
    process.env.NODE_ENV === "development" &&
    query.demo === "1";

  const user = demo ? null : await getCurrentUser();

  const member = user
    ? {
        id: user.id,
        name: "",
        moderator: user.role === "admin",
      }
    : null;

  return (
    <>
      {!demo && <Header />}

      <main className={styles.page}>
        <header className={styles.intro}>
          <p className={styles.eyebrow}>
            Healthspan Report
          </p>

          <h1>Community Group</h1>

          <Link
            href={demo ? "/community?demo=1" : "/community"}
          >
            ← Back to Community
          </Link>
        </header>

        <CommunityExperience
          member={member}
          demo={demo}
          initialGroupId={groupId}
        />
      </main>

      {!demo && <Footer />}
    </>
  );
}
