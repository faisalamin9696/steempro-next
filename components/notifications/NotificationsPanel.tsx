"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@heroui/button";
import { Input } from "@heroui/input";
import { Tooltip } from "@heroui/tooltip";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  AtSign,
  Bell,
  CheckCheck,
  Heart,
  Inbox,
  MessageCircle,
  Repeat,
  Search,
  UserPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { twMerge } from "tailwind-merge";
import dayjs from "@/libs/dayjs";
import { useAppSelector } from "@/hooks/redux/store";
import {
  NOTIFICATION_TYPE_FILTERS,
  useNotificationFilters,
  type NotificationTypeKey,
} from "@/hooks/useNotificationFilters";
import { useNotifications } from "@/hooks/useNotifications";
import { useSteemUtils } from "@/hooks/useSteemUtils";
import NotificationRow, {
  NotificationRowSkeleton,
} from "./NotificationRow";

const TYPE_ICONS = {
  all: Inbox,
  vote: Heart,
  reply: MessageCircle,
  mention: AtSign,
  follow: UserPlus,
  resteem: Repeat,
} as const;

const TYPE_COLORS: Record<"all" | NotificationTypeKey, string> = {
  all: "text-primary",
  vote: "text-rose-500",
  reply: "text-blue-500",
  mention: "text-purple-500",
  follow: "text-emerald-500",
  resteem: "text-amber-500",
};

interface NotificationsPanelProps {
  username: string;
  /** Only the owner can broadcast `setLastRead`, so hide the action otherwise. */
  isMe: boolean;
  variant?: "page" | "modal";
  onNavigate?: () => void;
  className?: string;
}

function NotificationsPanel({
  username,
  isMe,
  variant = "page",
  onNavigate,
  className,
}: NotificationsPanelProps) {
  const t = useTranslations("Profile");
  const { types, sort, unreadOnly, updateFilters, toggleType, hydrated } =
    useNotificationFilters();
  const {
    notifications,
    loading,
    fetchNotifications,
    markAllAsRead,
    loadMore,
    isPending,
    hasMore,
  } = useNotifications(username);
  const [query, setQuery] = useState("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const globalUnread = useAppSelector(
    (s) => s.commonReducer.values,
  ).unread_notifications_count;

  const { globalProps } = useSteemUtils();

  const rewardFactor = useMemo(() => {
    const { recent_reward_claims, total_reward_fund, median_price } =
      globalProps;
    if (!recent_reward_claims || !total_reward_fund) return 0;
    return (total_reward_fund / recent_reward_claims) * median_price;
  }, [globalProps]);

  // A single selected type can be filtered by SDS; several types are merged
  // from the unfiltered feed below so one list can show them together.
  const serverType = types.length === 1 ? types[0] : "all";

  useEffect(() => {
    // Wait for the remembered filters so the first request already carries them.
    if (!hydrated || !username) return;
    fetchNotifications(true, serverType);
  }, [username, serverType, hydrated, fetchNotifications]);

  const visibleNotifications = useMemo(() => {
    let result = notifications;

    if (types.length > 0) {
      result = result.filter((notification) =>
        types.includes(notification.type as NotificationTypeKey),
      );
    }

    if (unreadOnly) {
      result = result.filter((notification) => !notification.read);
    }

    const trimmedQuery = query.trim().toLowerCase();
    if (trimmedQuery) {
      result = result.filter(
        (notification) =>
          notification.from.toLowerCase().includes(trimmedQuery) ||
          notification.message.toLowerCase().includes(trimmedQuery) ||
          notification.url.toLowerCase().includes(trimmedQuery),
      );
    }

    return [...result].sort((a, b) =>
      sort === "newest"
        ? b.timestamp - a.timestamp
        : a.timestamp - b.timestamp,
    );
  }, [notifications, types, unreadOnly, query, sort]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof visibleNotifications>();
    const today = dayjs();
    const yesterday = dayjs().subtract(1, "day");

    for (const notification of visibleNotifications) {
      const date = dayjs.unix(notification.timestamp);
      const label = date.isSame(today, "day")
        ? t("notifications.today")
        : date.isSame(yesterday, "day")
          ? t("notifications.yesterday")
          : date.format("MMMM D, YYYY");

      const group = map.get(label);
      if (group) group.push(notification);
      else map.set(label, [notification]);
    }

    return [...map.entries()];
  }, [visibleNotifications, t]);

  const hasUnread =
    isMe && (globalUnread > 0 || notifications.some((n) => !n.read));

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      await loadMore(notifications.length, serverType);
    } catch (error) {
      console.error("Failed to load more notifications", error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const showSkeleton = !hydrated || (loading && notifications.length === 0);

  return (
    <div className={twMerge("flex flex-col gap-3", className)}>
      {/* FILTERS — chips wrap so every filter stays visible without a scrollbar. */}
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {(["all", ...NOTIFICATION_TYPE_FILTERS] as const).map((key) => {
            const Icon = TYPE_ICONS[key];
            const active =
              key === "all" ? types.length === 0 : types.includes(key);
            const label =
              key === "all"
                ? t("notifications.allTypes")
                : t(`notifications.typeLabels.${key}`);

            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (key === "all") updateFilters({ types: [] });
                  else toggleType(key);
                }}
                className={twMerge(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-default-200 text-default-600 hover:bg-default-100",
                )}
              >
                <Icon
                  size={15}
                  className={active ? TYPE_COLORS[key] : "text-default-500"}
                />
                {label}
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={unreadOnly}
            onClick={() => updateFilters({ unreadOnly: !unreadOnly })}
            className={twMerge(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
              unreadOnly
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-default-200 text-default-600 hover:bg-default-100",
            )}
          >
            <span
              className={twMerge(
                "h-2 w-2 rounded-full",
                unreadOnly ? "bg-primary" : "bg-default-400",
              )}
            />
            {t("notifications.unreadOnly")}
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Tooltip
            content={
              sort === "newest"
                ? t("notifications.newest")
                : t("notifications.oldest")
            }
          >
            <Button
              isIconOnly
              size="md"
              variant="light"
              radius="full"
              aria-label={
                sort === "newest"
                  ? t("notifications.newest")
                  : t("notifications.oldest")
              }
              onPress={() =>
                updateFilters({
                  sort: sort === "newest" ? "oldest" : "newest",
                })
              }
            >
              {sort === "newest" ? (
                <ArrowDownWideNarrow size={18} />
              ) : (
                <ArrowUpNarrowWide size={18} />
              )}
            </Button>
          </Tooltip>

          {hasUnread && (
            <Tooltip content={t("notifications.markAllRead")}>
              <Button
                isIconOnly
                size="md"
                variant="flat"
                color="primary"
                radius="full"
                aria-label={t("notifications.markAllRead")}
                isLoading={isPending}
                onPress={markAllAsRead}
              >
                {!isPending && <CheckCheck size={18} />}
              </Button>
            </Tooltip>
          )}
        </div>
      </div>

      {variant === "page" && (
        <Input
          value={query}
          onValueChange={setQuery}
          isClearable
          inputMode="search"
          placeholder={t("notifications.searchPlaceholder")}
          startContent={<Search size={17} className="text-muted" />}
        />
      )}

      {/* LIST */}
      <div
        className={twMerge(
          "min-h-0 flex-1",
          variant === "modal" && "overflow-y-auto",
        )}
      >
        {showSkeleton ? (
          <div className="flex flex-col gap-1 py-1">
            {[...Array(5)].map((_, index) => (
              <NotificationRowSkeleton key={index} />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center text-muted">
            <div className="rounded-full bg-default-100/60 p-4">
              <Bell size={26} className="opacity-60" />
            </div>
            <p className="text-sm">{t("notifications.empty")}</p>
          </div>
        ) : (
          <>
            {groups.map(([label, items]) => (
              <section key={label}>
                <h3
                  className={twMerge(
                    "z-10 -mx-1 px-1 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted",
                    variant === "modal" &&
                      "sticky top-0 bg-content1/90 backdrop-blur",
                  )}
                >
                  {label}
                </h3>
                <div className="flex flex-col gap-1">
                  {items.map((notification) => (
                    <NotificationRow
                      key={`${notification.type}-${notification.id}`}
                      notification={notification}
                      rewardFactor={rewardFactor}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              </section>
            ))}

            {hasMore && (
              <div className="flex justify-center py-3">
                <Button
                  size="md"
                  variant="light"
                  radius="full"
                  onPress={handleLoadMore}
                  isLoading={isLoadingMore}
                  isDisabled={isLoadingMore}
                >
                  {t("notifications.loadMore")}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default NotificationsPanel;
