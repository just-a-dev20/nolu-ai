import { createFileRoute } from "@tanstack/react-router";
import { PersonalPage } from "../components/personal/PersonalPage";

export const Route = createFileRoute("/_chat/dots")({
  component: () => <PersonalPage kind="dot" />,
});
