import type { Metadata } from "next";
import Link from "next/link";

import { Header, Footer } from "@/components/layout";
import CommunityGroupDetails from "@/components/community/CommunityGroupDetails";

import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Community Group | Healthspan Report",
  description: "Learn more about a Healthspan community group.",
};

interface GroupPageProps {
  params: Promise<{
    groupId: string;
  }>;
}

export default async function GroupPage({
  params,
}: GroupPageProps) {
  const { groupId } = await params;

  return (
    <>
      <Header />

      <main className={styles.container}>
        <Link
          href="/community"
          className={styles.backLink}
        >
          ← Back to Community
        </Link>

        <CommunityGroupDetails
          key={groupId}
          groupId={groupId}
        />
      </main>

      <Footer />
    </>
  );
}
