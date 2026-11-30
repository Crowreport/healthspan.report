
"use client";

import { useEffect, useState } from "react";

import GroupList, {
  type GroupPreview,
} from "@/components/community/GroupList";

import { getCommunityGroups } from "@/lib/community/groups";

type LoadStatus = "loading" | "success" | "error";

interface GroupsState {
  groups: GroupPreview[];
  status: LoadStatus;
}

export default function CommunityGroups() {
  const [state, setState] = useState<GroupsState>({
    groups: [],
    status: "loading",
  });

  useEffect(() => {
    let cancelled = false;

    getCommunityGroups()
      .then((data) => {
        if (cancelled) return;

        const groups: GroupPreview[] = data.map((group) => ({
          id: group.id,
          name: group.name,
          description: group.description,
          host: group.host,
          href: `/community/${encodeURIComponent(group.id)}`,
        }));

        setState({
          groups,
          status: "success",
        });
      })
      .catch((error) => {
        console.error("Failed to load community groups:", error);

        if (!cancelled) {
          setState({
            groups: [],
            status: "error",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <GroupList
      groups={state.groups}
      status={state.status}
      emptyMessage="No groups are visible right now. You may need to sign in."
    />
  );
}
