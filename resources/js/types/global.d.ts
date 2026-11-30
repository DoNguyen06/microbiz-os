import type { Auth } from '@/types/auth';
import type { CurrentWorkspace, WorkspaceSummary } from '@/types/ledger';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            sidebarOpen: boolean;
            locale: 'vi' | 'en';
            workspace: CurrentWorkspace | null;
            workspaces: WorkspaceSummary[];
            [key: string]: unknown;
        };
    }
}
