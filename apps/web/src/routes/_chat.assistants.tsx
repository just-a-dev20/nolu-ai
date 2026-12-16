import { createFileRoute } from "@tanstack/react-router";
import { PersonalPage } from "../components/personal/PersonalPage";

export const Route = createFileRoute("/_chat/assistants")({
  component: () => <PersonalPage kind="dot" />,
});
