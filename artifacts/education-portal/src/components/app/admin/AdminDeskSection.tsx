import type { ReactNode } from 'react';

import { AdminParamGroup } from '@/components/app/admin/AdminParamGroup';

type AdminDeskSectionProps = {
  id: string;
  title: string;
  description?: string;
  cdcRef?: string;
  headingId: string;
  children: ReactNode;
  action?: ReactNode;
  wide?: boolean;
};

export function AdminDeskSection({
  id,
  title,
  description,
  cdcRef,
  headingId,
  children,
  action,
  wide,
}: AdminDeskSectionProps) {
  return (
    <div className={wide ? 'admin-desk-span' : undefined}>
      <AdminParamGroup
        id={id}
        title={title}
        description={description}
        cdcRef={cdcRef}
        headingId={headingId}
        action={action}
        collapsible={false}
      >
        {children}
      </AdminParamGroup>
    </div>
  );
}
