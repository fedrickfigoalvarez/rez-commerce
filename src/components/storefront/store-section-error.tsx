import { StoreRetryButton } from "@/components/storefront/store-retry-button";
import { FeedbackAlert } from "@/components/ui/feedback-alert";

type StoreSectionErrorProps = {
  message: string;
};

export function StoreSectionError({ message }: StoreSectionErrorProps) {
  return (
    <div className="space-y-4">
      <FeedbackAlert tone="error">{message}</FeedbackAlert>
      <StoreRetryButton />
    </div>
  );
}
