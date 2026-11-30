
import styles from "./GroupDetails.module.css";

export interface GroupDetail {
  id: string;
  name: string;
  description: string;
  host: string;
}

type GroupDetailsStatus =
  | "loading"
  | "loaded"
  | "error"
  | "unavailable";

interface GroupDetailsProps {
  group: GroupDetail | null;
  status: GroupDetailsStatus;
}

export default function GroupDetails({
  group,
  status,
}: GroupDetailsProps) {
  if (status === "loading") {
    return (
      <section className={styles.container}>
        <h1 className={styles.title}>Community Group</h1>
        <p role="status" className={styles.message}>
          Loading group details...
        </p>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className={styles.container}>
        <h1 className={styles.title}>Community Group</h1>
        <p role="alert" className={styles.message}>
          We could not load this group. Please try again later.
        </p>
      </section>
    );
  }

  if (status === "unavailable") {
    return (
      <section className={styles.container}>
        <h1 className={styles.title}>Community Group</h1>
        <p role="status" className={styles.message}>
          Group details will be available once the
          Community backend is connected.
        </p>
      </section>
    );
  }

  if (!group) {
    return (
      <section className={styles.container}>
        <h1 className={styles.title}>Group not found</h1>
        <p className={styles.message}>
          This group is not available. If you are signed out,
          please sign in and try again.
        </p>
      </section>
    );
  }

  return (
    <article className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>{group.name}</h1>

        <p className={styles.description}>
          {group.description}
        </p>

        <p className={styles.host}>
          <strong>Hosted by:</strong> {group.host}
        </p>
      </header>
    </article>
  );
}
