
"use client";

import { useEffect, useState } from "react";

import GroupDetails, {
  type GroupDetail,
} from "./GroupDetails";

import { getCommunityGroupById } from "@/lib/community/groups";

type LoadStatus = "loading" | "loaded" | "error";

interface GroupState {
  group: GroupDetail | null;
  status: LoadStatus;
}

interface CommunityGroupDetailsProps {
  groupId: string;
}

export default function CommunityGroupDetails({
  groupId,
}: CommunityGroupDetailsProps) {
  const [state, setState] = useState<GroupState>({
    group: null,
    status: "loading",
  });

  useEffect(() => {
    let cancelled = false;

    getCommunityGroupById(groupId)
      .then((group) => {
        if (cancelled) return;

        setState({
          group,
          status: "loaded",
        });
      })
      .catch((error) => {
        console.error("Failed to load group:", error);

        if (!cancelled) {
          setState({
            group: null,
            status: "error",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [groupId]);

  return (
    <GroupDetails
      group={state.group}
      status={state.status}
    />
  );
}
