"use client";

import { Button } from "@heroui/button";
import { Badge } from "@heroui/badge";
import Image from "next/image";
import Link from "@/components/ui/CustomLink";
import { useSession } from "next-auth/react";
import { twMerge } from "tailwind-merge";
import { mutate } from "swr";
import { useAppSelector } from "@/hooks/redux/store";
import SAvatar from "../ui/SAvatar";
import { loginAccent } from "@/utils/loginAccent";
import SDrawer from "./SDrawer";
import SPopover from "../ui/SPopover";
import { Chip } from "@heroui/chip";
import { Spinner } from "@heroui/spinner";
import LogoutButton from "../ui/LogoutButton";
import { useAccountsContext } from "../auth/AccountsContext";
import {
  Bell,
  DatabaseZap,
  LogIn,
  Plus,
  RotateCw,
  Search,
  Smartphone,
  X,
  User,
  Wallet,
  Zap,
  Video,
  FileText,
} from "lucide-react";
import ManageAccountsButton from "../auth/ManageAccountsButton";
import { useState } from "react";
import SearchModal from "../search/SearchModal";
import NotificationsModal from "../notifications/NotificationsModal";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Divider } from "@heroui/divider";

export async function refreshData(username?: string | null) {
  mutate("globals");
  if (!username) return;
  mutate(`account-${username}`);
  mutate(`unread-chat-${username}`);
  mutate(`account-unread-notifications-${username}`);
}

function SNavbar() {
  const t = useTranslations("Navbar");
  const authT = useTranslations("Auth");
  const profileT = useTranslations("Profile");

  const { data: session, status } = useSession();
  const isAuth = status === "authenticated";
  const [isSearchModal, setIsSearchModal] = useState(false);
  const [isNotificationsModal, setIsNotificationsModal] = useState(false);
  const pathname = usePathname();

  // Optimize selector to only pick what we need?
  // Redux useSelector with object equality check might be better if performance is critical,
  // but simpler here:
  const { unread_notifications_count, unread_count_chat, isLoadingAccount } =
    useAppSelector((s) => s.commonReducer.values);

  const unreadCount = unread_notifications_count + unread_count_chat;
  const loginData = useAppSelector((state) => state.loginReducer.value);
  const { manageAccounts, current, phoneConnected, endPhoneSession } =
    useAccountsContext();

  return (
    <>
      <nav
        className={twMerge(
          "sticky top-0 z-50 h-16 flex items-center px-4 border-b border-default-100/50 bg-background/70 backdrop-blur-xl supports-backdrop-filter:bg-background/60",

          (pathname === "/shorts" || pathname === "/shorts/submit") &&
            "hidden md:flex",
        )}
      >
        {/* LEFT */}
        <div className="flex items-center gap-3">
          <SDrawer />

          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/logo-default.png"
              alt="SteemPro"
              priority
              height={30}
              width={150}
              className="hidden md:block w-auto h-8"
              style={{
                width: "auto",
              }}
            />

            <Image
              src="/steempro-logo.svg"
              alt="SteemPro"
              height={32}
              width={32}
              className="md:hidden w-8 h-8"
              priority={true}
              loading="eager"
            />
          </Link>

          {/* Live-session status, both breakpoints — replaces the floating
              bottom-right pill (it covered the scroll-to-top button) and the
              logo badge. While a phone is attached no QR ever pops up (actions
              pass straight through), so this is the standing cue that the
              session is live, and its × is the explicit way to close it: the
              phone drops its watch card and the next action waits for a fresh
              scan. */}
          {phoneConnected && (
            <span
              role="status"
              aria-live="polite"
              aria-label="Phone connected"
              className="flex items-center gap-1.5 rounded-full border border-divider bg-background py-1 pl-2.5 pr-1 shadow-sm"
            >
              {/* The icon keeps the old dot's green so "live" still reads as a
                  state, not decoration; screen readers get the full phrase via
                  the wrapper's aria-label. */}
              <Smartphone size={14} className="shrink-0 text-success" />
              <span className="text-xs font-semibold whitespace-nowrap">
                Connected
              </span>
              <Button
                isIconOnly
                size="sm"
                variant="light"
                aria-label="End phone connection"
                onPress={endPhoneSession}
              >
                <X size={14} />
              </Button>
            </span>
          )}
        </div>

        {/* RIGHT */}
        <div className="ml-auto flex items-center gap-3 md:gap-3">
          {/* Search Trigger */}
          <div
            className="hidden 1md:flex items-center gap-2 px-3 py-2 rounded-full bg-default-100/50 hover:bg-default-200/50 text-muted cursor-pointer transition-colors w-64 group"
            onClick={() => setIsSearchModal(true)}
          >
            <Search size={18} className="group-hover:text-foreground" />
            <span className="text-sm">{t("search")}</span>
          </div>

          <Button
            isIconOnly
            variant="light"
            radius="full"
            className="1md:hidden text-default-700"
            onPress={() => setIsSearchModal(true)}
          >
            <Search size={22} />
          </Button>

          {/* Shorts Button */}
          {/* <Button
            as={Link}
            href="/shorts"
            radius="full"
            variant="flat"
            color="secondary"
            startContent={<Video size={18} />}
          >
            {"Shorts"}
          </Button> */}

          {/* Create Button (Desktop) */}
          <div className="hidden md:flex">
            <Button
              radius="full"
              color="primary"
              variant="shadow"
              className="font-medium shadow-primary/20"
              startContent={<Plus size={18} />}
              as={Link}
              href="/submit"
            >
              {t("create")}
            </Button>

            {/* <SPopover
              placement="bottom-end"
              trigger={
                <Button
                  radius="full"
                  color="primary"
                  variant="shadow"
                  className="font-medium shadow-primary/20"
                  startContent={<Plus size={18} />}
                >
                  {t("create")}
                </Button>
              }
            >
              {(onClose) => (
                <div className="w-48 p-1 flex flex-col gap-1">
                  <Button
                    as={Link}
                    href="/submit"
                    variant="light"
                    className="justify-start h-11"
                    onPress={onClose}
                    startContent={
                      <FileText size={18} className="text-primary" />
                    }
                  >
                    {"Create Post"}
                  </Button>
                  <Button
                    variant="light"
                    className="justify-start h-11"
                    as={Link}
                    href="/shorts/submit"
                    onPress={onClose}
                    startContent={
                      <Video size={18} className="text-secondary" />
                    }
                  >
                    {"Create Short"}
                  </Button>
                </div>
              )}
            </SPopover> */}
          </div>

          {/* Notifications */}
          {isAuth && (
            <div className="hidden md:flex">
              <Badge
                size="sm"
                shape="circle"
                placement="top-right"
                color="primary"
                content={unreadCount > 0 ? "" : undefined}
                showOutline={unreadCount > 0}
                classNames={{ badge: "right-2 top-2" }}
                className={twMerge(
                  "z-0",
                  // commonData.unread_count_chat > 0 &&
                  //   "border-green-400 animate-pulse border-2"
                )}
              >
                <Button
                  variant="light"
                  radius="md"
                  isIconOnly
                  size="md"
                  aria-label={profileT("notifications.title")}
                  onPress={() => setIsNotificationsModal(true)}
                >
                  <Bell size={20} />
                </Button>
              </Badge>
            </div>
          )}

          {/* Authentication */}
          {!isAuth ? (
            <Button
              className="hidden md:flex font-medium"
              radius="full"
              variant="flat"
              color="primary"
              startContent={<LogIn size={18} />}
              isLoading={status === "loading"}
              isDisabled={status === "loading"}
              onPress={manageAccounts}
            >
              {authT("login")}
            </Button>
          ) : (
            <div className="flex items-center gap-4">
              <Divider orientation="vertical" className="h-6" />
              <SPopover
                placement="bottom-end"
                shouldCloseOnBlur={false}
                trigger={
                  <SAvatar
                    username={session?.user?.name ?? ""}
                    className="cursor-pointer transition-transform hover:scale-105"
                    showLink={false}
                    isBordered
                    color={loginAccent(current)}
                  />
                }
              >
                {(onClose) => (
                  <div className="w-52 p-1">
                    {/* Popover Header Stats */}
                    <div className="flex items-center justify-between gap-1 mb-2 p-1">
                      <div className="flex gap-2">
                        <Chip
                          size="sm"
                          variant="flat"
                          classNames={{
                            base: "bg-warning/10 border-warning/20 border text-warning h-7",
                            content:
                              "flex gap-1 items-center px-1 font-mono font-bold",
                          }}
                        >
                          <Zap size={14} className="fill-current" />
                          {loginData.upvote_mana_percent}%
                        </Chip>
                        <Chip
                          size="sm"
                          variant="flat"
                          classNames={{
                            base: "bg-primary/10 border-primary/20 border text-primary h-7",
                            content:
                              "flex gap-1 items-center px-1 font-mono font-bold",
                          }}
                        >
                          <DatabaseZap size={14} />
                          {loginData.rc_mana_percent}%
                        </Chip>
                      </div>

                      <Button
                        title={t("refresh")}
                        variant="flat"
                        isIconOnly
                        radius="full"
                        onPress={() => refreshData(session?.user?.name)}
                        className="w-7 h-7 min-w-0"
                      >
                        {isLoadingAccount ? (
                          <Spinner size="sm" color="current" />
                        ) : (
                          <RotateCw size={14} />
                        )}
                      </Button>
                    </div>

                    <div className="flex flex-col gap-1">
                      <Button
                        as={Link}
                        variant="light"
                        className="justify-start h-auto py-2 px-3 data-[hover=true]:bg-default/60"
                        href={`/@${session?.user?.name}`}
                        onPress={onClose}
                        startContent={<User size={20} className="text-muted" />}
                      >
                        <div className="flex flex-col items-start gap-0">
                          <span className="text-sm font-semibold">
                            {t("profile")}
                          </span>
                          <span className="text-[11px] text-default-500 font-mono lowercase">
                            @{session?.user?.name}
                          </span>
                        </div>
                      </Button>

                      <Button
                        as={Link}
                        variant="light"
                        className="justify-start h-10 px-3 data-[hover=true]:bg-default/60"
                        href={`/@${session?.user?.name}/wallet`}
                        onPress={onClose}
                        startContent={
                          <Wallet size={18} className="text-muted" />
                        }
                      >
                        {t("wallet")}
                      </Button>

                      <ManageAccountsButton
                        variant="light"
                        className="justify-start h-10 px-3 data-[hover=true]:bg-default/60 "
                        onPress={onClose}
                        iconSize={18}
                        iconClass="text-muted"
                      />

                      <div className="my-1 border-t border-default-100/50" />

                      <LogoutButton
                        variant="light"
                        className="justify-start h-10 px-3 text-danger data-[hover=true]:bg-danger/10"
                        onPress={onClose}
                      />
                    </div>
                  </div>
                )}
              </SPopover>
            </div>
          )}
        </div>
      </nav>

      <SearchModal
        isOpen={isSearchModal}
        onOpenChange={setIsSearchModal}
        onClose={() => setIsSearchModal(false)}
      />

      <NotificationsModal
        isOpen={isNotificationsModal}
        onOpenChange={setIsNotificationsModal}
      />
    </>
  );
}

export default SNavbar;
