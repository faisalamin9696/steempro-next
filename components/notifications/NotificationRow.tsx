"use client";

import {
  AtSign,
  Bell,
  Heart,
  MessageCircle,
  Repeat,
  UserPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { twMerge } from "tailwind-merge";
import dayjs from "@/libs/dayjs";
import type { CustomNotification } from "@/hooks/useNotifications";
import Link from "@/components/ui/CustomLink";
import SAvatar from "@/components/ui/SAvatar";

const TYPE_CONFIG: Record<
  string,
  { icon: React.ElementType; badgeClass: string; chipClass: string }
> = {
  vote: {
    icon: Heart,
    badgeClass: "bg-rose-500 text-white",
    chipClass: "bg-rose-500/10 text-rose-500",
  },
  reply: {
    icon: MessageCircle,
    badgeClass: "bg-blue-500 text-white",
    chipClass: "bg-blue-500/10 text-blue-500",
  },
  mention: {
    icon: AtSign,
    badgeClass: "bg-purple-500 text-white",
    chipClass: "bg-purple-500/10 text-purple-500",
  },
  follow: {
    icon: UserPlus,
    badgeClass: "bg-emerald-500 text-white",
    chipClass: "bg-emerald-500/10 text-emerald-500",
  },
  resteem: {
    icon: Repeat,
    badgeClass: "bg-amber-500 text-white",
    chipClass: "bg-amber-500/10 text-amber-500",
  },
};

const FALLBACK = {
  icon: Bell,
  badgeClass: "bg-default-500 text-white",
  chipClass: "bg-default-500/10 text-default-500",
};

function NotificationRow({
  notification,
  rewardFactor,
  onNavigate,
}: {
  notification: CustomNotification;
  rewardFactor: number;
  onNavigate?: () => void;
}) {
  const t = useTranslations("Profile");
  const config = TYPE_CONFIG[notification.type] ?? FALLBACK;
  const Icon = config.icon;
  const isKnownType = Boolean(TYPE_CONFIG[notification.type]);

  const actionText = isKnownType
    ? t(`notifications.actions.${notification.type}`)
    : notification.message;
  const typeLabel = isKnownType
    ? t(`notifications.typeLabels.${notification.type}`)
    : notification.type;

  const amount = rewardFactor * (notification.voted_rshares ?? 0);
  const showAmount =
    notification.type === "vote" && Number.isFinite(amount) && amount >= 0.01;

  return (
    <Link
      href={notification.url}
      onClick={onNavigate}
      className={twMerge(
        "group flex items-start gap-3 rounded-2xl px-3 py-3 transition-colors",
        notification.read
          ? "hover:bg-default-100/70"
          : "bg-primary/[0.06] hover:bg-primary/10",
      )}
    >
      <div className="relative shrink-0">
        <SAvatar
          username={notification.from}
          size={40}
          showLink={false}
          className="mt-0.5"
        />
        <span
          className={twMerge(
            "absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-content1 shadow-sm",
            config.badgeClass,
          )}
        >
          <Icon size={11} strokeWidth={2.5} />
        </span>
      </div>

      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-sm leading-relaxed text-foreground/90">
          <span className="font-semibold text-foreground">
            @{notification.from}
          </span>{" "}
          <span className="text-default-600">{actionText}</span>
          {showAmount && (
            <span className="ml-1 whitespace-nowrap font-medium text-emerald-600 dark:text-emerald-400">
              +${amount.toFixed(2)}
            </span>
          )}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span
            className={twMerge(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
              config.chipClass,
            )}
          >
            <Icon size={10} strokeWidth={2.5} />
            {typeLabel}
          </span>
          <span>{dayjs.unix(notification.timestamp).fromNow()}</span>
        </div>
      </div>

      {!notification.read && (
        <span
          className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary"
          aria-label={t("notifications.unreadLabel")}
        />
      )}
    </Link>
  );
}

export function NotificationRowSkeleton() {
  return (
    <div className="flex items-start gap-3 px-3 py-3">
      <div className="h-10 w-10 shrink-0 animate-pulse rounded-md bg-default-200/70" />
      <div className="flex-1 space-y-2 py-1">
        <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-default-200/70" />
        <div className="h-3 w-24 animate-pulse rounded-full bg-default-200/50" />
      </div>
    </div>
  );
}

export default NotificationRow;
