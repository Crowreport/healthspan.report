import type { Metadata } from "next";
import { Header, Footer } from "@/components/layout";
import styles from "./page.module.css";
import GroupList from "@/components/community/GroupList";
import CommunityGroups from "@/components/community/CommunityGroups";

export const metadata: Metadata = {
  title: "Community | Healthspan Report",
  description:
    "Discover Healthspan community groups and connect with other members.",
};

export default function CommunityPage() {
  return (
    <>
      <Header />

      <main className={styles.container}>
        <header className={styles.pageHeader}>
          <h1 className={styles.title}>Community</h1>
          <p className={styles.description}>
            Connect with others, share experiences, and
            explore topics that matter to you.
          </p>
        </header>

        <section
          className={styles.section}
          aria-labelledby="explore-heading"
        >
          <h2 id="explore-heading" className={styles.sectionTitle}>
            Explore Groups
          </h2>

        <CommunityGroups />
        </section>

        <section
          className={styles.section}
          aria-labelledby="my-groups-heading"
        >
          <h2 id="my-groups-heading" className={styles.sectionTitle}>
            My Groups
          </h2>

        <GroupList groups={[]} status="unavailable" />
        </section>
      </main>

      <Footer />
    </>
  );
}