import { LoadingPage } from "@/components/ui";

export default function Loading() {
  return (
    <LoadingPage
      title="Projects"
      subtitle="Manage your projects and role configurations"
      loadingMessage="Loading projects..."
      loadingSubtext="Fetching projects from the repository"
    />
  );
}
