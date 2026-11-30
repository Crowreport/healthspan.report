
import Link from "next/link";
import styles from "./GroupCard.module.css";

interface GroupCardProps {
  name: string;
  description: string;
  host: string;
  href?: string;
}

export default function GroupCard({
  name,
  description,
  host,
  href,
}: GroupCardProps) {
  return (
    <article className={styles.card}>
      <div className={styles.content}>
        <h3 className={styles.title}>{name}</h3>

        <p className={styles.description}>
          {description}
        </p>

        <p className={styles.host}>
          <span className={styles.hostLabel}>Hosted by </span>
          {host}
        </p>
      </div>

      {href && (
        <Link
          href={href}
          className={styles.action}
          aria-label={`View ${name} group`}
        >
          View group
        </Link>
      )}
    </article>
  );
}
