import { useState } from 'react';
import { Upload } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

import { DocumentComposeDialog } from '@/components/app/documents/DocumentComposeDialog';
import { ActionButton } from '@/components/public/ActionButton';
import { exposesAgentsAccess } from '@/config/agents-portal';
import { appRoutes } from '@/content/routes';
import { useAuthMe } from '@workspace/api-client-react';

type PublicDocumentUploadButtonProps = {
  testId?: string;
};

export function PublicDocumentUploadButton({ testId = 'button-upload-public-doc' }: PublicDocumentUploadButtonProps) {
  const queryClient = useQueryClient();
  const { data: authData, isLoading } = useAuthMe();
  const [composeOpen, setComposeOpen] = useState(false);

  const isAuthenticated = Boolean(authData?.user);
  const canPublishPublic = (authData?.user.roles.map((role) => role.code) ?? []).some(
    (code) => code === 'dvs_director' || code === 'dvs_staff',
  );

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    if (!exposesAgentsAccess()) {
      return null;
    }
    return (
      <ActionButton
        href={`${appRoutes.login}?returnTo=${encodeURIComponent(appRoutes.documents)}`}
        variant="secondary"
        testId={testId}
      >
        <Upload size={16} aria-hidden="true" />
        Déposer un fichier
      </ActionButton>
    );
  }

  return (
    <>
      <ActionButton variant="secondary" testId={testId} onClick={() => setComposeOpen(true)}>
        <Upload size={16} aria-hidden="true" />
        Déposer un fichier
      </ActionButton>
      <DocumentComposeDialog
        open={composeOpen}
        onOpenChange={(open) => {
          setComposeOpen(open);
          if (!open) {
            void queryClient.invalidateQueries({ queryKey: ['/api/documents/public'] });
          }
        }}
        canPublishPublic={canPublishPublic}
      />
    </>
  );
}
