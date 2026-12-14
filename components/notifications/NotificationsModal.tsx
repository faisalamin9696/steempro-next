"use client";

import { Button } from "@heroui/button";
import { ArrowRight, Bell } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import Link from "@/components/ui/CustomLink";
import SModal from "@/components/ui/SModal";
import { useAppSelector } from "@/hooks/redux/store";
import NotificationsPanel from "./NotificationsPanel";

interface NotificationsModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

function NotificationsModal({ isOpen, onOpenChange }: NotificationsModalProps) {
  const t = useTranslations("Profile");
  const { data: session } = useSession();
  const username = session?.user?.name;
  const unreadCount = useAppSelector(
    (s) => s.commonReducer.values,
  ).unread_notifications_count;

  return (
    <SModal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      size="lg"
      placement="top"
      scrollBehavior="inside"
      className="mt-16 sm:mt-20 sm:max-w-[560px]"
      bodyClass="max-h-[65vh] p-3 sm:p-4"
      title={() => (
        <span className="flex items-center gap-2">
          <Bell size={18} className="text-primary" />
          {t("notifications.title")}
        </span>
      )}
      description={
        unreadCount > 0
          ? t("notifications.unread", { count: unreadCount })
          : t("notifications.allCaughtUp")
      }
      footer={(onClose) => (
        <div className="flex w-full items-center justify-end">
          {username && (
            <Button
              as={Link}
              href={`/@${username}/notifications`}
              size="sm"
              variant="flat"
              color="primary"
              radius="full"
              onPress={onClose}
              endContent={<ArrowRight size={15} />}
            >
              {t("notifications.viewAll")}
            </Button>
          )}
        </div>
      )}
    >
      {() =>
        username ? (
          <NotificationsPanel
            username={username}
            isMe
            variant="modal"
            onNavigate={() => onOpenChange(false)}
          />
        ) : null
      }
    </SModal>
  );
}

export default NotificationsModal;
