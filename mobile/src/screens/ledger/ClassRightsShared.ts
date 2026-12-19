import type { useClassRights } from '@ledova/shared';

export type Rights = ReturnType<typeof useClassRights>;
export type Editor = NonNullable<Rights['editor']>;
