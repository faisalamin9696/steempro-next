"use client";

import { Bell } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import NotificationsPanel from "@/components/notifications/NotificationsPanel";
import PageHeader from "@/components/ui/PageHeader";
import SCard from "@/components/ui/SCard";
import { useAppSelector } from "@/hooks/redux/store";

const NotificationsCard = ({ username }: { username: string }) => {
  const t = useTranslations("Profile");
  const unreadCount = useAppSelector(
    (s) => s.commonReducer.values,
  ).unread_notifications_count;
  const { data: session } = useSession();

  const isMe = session?.user?.name === username;

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title={t("notifications.title")}
        icon={Bell}
        size="sm"
        iconSize={20}
        description={
          isMe
            ? unreadCount > 0
              ? t("notifications.unread", { count: unreadCount })
              : t("notifications.allCaughtUp")
            : ""
        }
      />

      <SCard
        className="card p-0"
        classNames={{ header: "hidden", body: "p-3 sm:p-4" }}
      >
        <NotificationsPanel username={username} isMe={isMe} variant="page" />
      </SCard>
    </div>
  );
};

export default NotificationsCard;
