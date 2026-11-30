import type { Metadata } from "next";
import { Header, Footer } from "@/components/layout";
import ProfileEditor from "./ProfileEditor";
import styles from "./profile.module.css";

export const metadata: Metadata = {
  title: "My profile | Healthspan Report",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <div className={styles.page}>
    <Header />
    <main className={styles.main}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>YOUR HEALTHSPAN ACCOUNT</p>
        <h1>Make yourself at home.</h1>
        <p>A little about you, and the things you enjoy. Update your profile whenever you like.</p>
      </div>
      <ProfileEditor />
    </main>
    <Footer />
  </div>;
}
