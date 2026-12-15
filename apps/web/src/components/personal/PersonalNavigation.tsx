import { useLocation, useNavigate } from "@tanstack/react-router";
import { BotIcon, MessagesSquareIcon } from "lucide-react";
import { T } from "gt-react";
import { SidebarMenuButton, useSidebarMobile } from "../ui/sidebar";

export function PersonalNavigation() {
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const pathname = useLocation({ select: (location) => location.pathname });
  const open = (to: "/chats" | "/dots") => {
    if (isMobile) setOpenMobile(false);
    void navigate({ to });
  };
  return (
    <div className="mb-1 grid grid-cols-2 gap-1">
      <SidebarMenuButton isActive={pathname === "/chats"} onClick={() => open("/chats")}>
        <MessagesSquareIcon />
        <T>Chats</T>
      </SidebarMenuButton>
      <SidebarMenuButton isActive={pathname === "/dots"} onClick={() => open("/dots")}>
        <BotIcon />
        <T>Dots</T>
      </SidebarMenuButton>
    </div>
  );
}
