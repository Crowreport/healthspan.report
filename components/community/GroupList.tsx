
import GroupCard from "./GroupCard";
import styles from "./GroupList.module.css";

export interface GroupPreview {
  id: string;
  name: string;
  description: string;
  host: string;
  href?: string;
}

type GroupListStatus =
  | "loading"
  | "success"
  | "error"
  | "unavailable";

interface GroupListProps {
  groups: GroupPreview[];
  status: GroupListStatus;
  emptyMessage?: string;
}

export default function GroupList({
  groups,
  status,
  emptyMessage = "No groups are available yet.",
}: GroupListProps) {
  if (status === "loading") {
    return (
      <p className={styles.message} role="status">
        Loading groups...
      </p>
    );
  }

  if (status === "error") {
    return (
      <p className={styles.message} role="alert">
        We couldn&apos;t load the groups. Please try again later.
      </p>
    );
  }

  if (status === "unavailable") {
    return (
      <p className={styles.message} role="status">
        Group listings are being connected to the backend.
      </p>
    );
  }

  if (groups.length === 0) {
    return <p className={styles.message}>{emptyMessage}</p>;
  }

  return (
    <ul className={styles.grid}>
      {groups.map((group) => (
        <li key={group.id}>
          <GroupCard
            name={group.name}
            description={group.description}
            host={group.host}
            href={group.href}
          />
        </li>
      ))}
    </ul>
  );
}
