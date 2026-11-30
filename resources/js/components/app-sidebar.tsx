import { Link, usePage } from '@inertiajs/react';
import { ArrowLeftRight, Check, ChevronsUpDown, Plus } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { dashboard } from '@/routes';
import { create as onboarding } from '@/routes/onboarding';
import { index as transactionsIndex } from '@/routes/workspace/transactions';
import type { NavItem } from '@/types';

function WorkspaceSwitcher() {
    const t = useT();
    const { workspace, workspaces } = usePage().props;
    if (!workspace) return null;

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent"
                            data-test="workspace-switcher"
                        >
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
                                {workspace.name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="grid flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-semibold">
                                    {workspace.name}
                                </span>
                                <span className="truncate text-xs text-muted-foreground">
                                    {t(
                                        `profile_${workspace.profile}` as MsgKey,
                                    )}
                                </span>
                            </span>
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
                        align="start"
                    >
                        <DropdownMenuLabel className="text-xs text-muted-foreground">
                            {t('switch_workspace')}
                        </DropdownMenuLabel>
                        {workspaces.map((w) => (
                            <DropdownMenuItem key={w.slug} asChild>
                                <Link
                                    href={transactionsIndex.url({
                                        workspace: w.slug,
                                    })}
                                >
                                    <span className="flex-1 truncate">
                                        {w.name}
                                    </span>
                                    {w.slug === workspace.slug && (
                                        <Check className="size-4" />
                                    )}
                                </Link>
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                            <Link href={onboarding()}>
                                <Plus className="size-4" />
                                {t('new_workspace')}
                            </Link>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}

export function AppSidebar() {
    const t = useT();
    const { workspace } = usePage().props;

    const mainNavItems: NavItem[] = workspace
        ? [
              {
                  title: t('nav_transactions'),
                  href: transactionsIndex({ workspace: workspace.slug }),
                  icon: ArrowLeftRight,
              },
          ]
        : [];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <WorkspaceSwitcher />
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} label={t('nav_section')} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
