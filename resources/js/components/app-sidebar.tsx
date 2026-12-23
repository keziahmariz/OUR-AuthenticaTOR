import { Link, usePage } from '@inertiajs/react';
import { GraduationCap, Signature, Upload } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { uploadTor } from '@/routes';
import { edit as editAcademicPrograms } from '@/routes/academic-programs';
import { edit as editSignatures } from '@/routes/signatures';
import type { NavItem } from '@/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Upload Transcript of Records',
        href: uploadTor(),
        icon: Upload,
    },
];

export function AppSidebar() {
    const { can, name } = usePage().props;
    const { setOpenMobile } = useSidebar();
    const adminNavItems: NavItem[] = [];

    if (can.manageSignatures) {
        adminNavItems.push({
            title: 'Signature References',
            href: editSignatures(),
            icon: Signature,
        });
    }

    if (can.manageAcademicPrograms) {
        adminNavItems.push({
            title: 'Academic Programs',
            href: editAcademicPrograms(),
            icon: GraduationCap,
        });
    }

    return (
        <Sidebar collapsible="icon">
            <SidebarHeader className="border-b border-sidebar-border">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="gap-3 group-data-[collapsible=icon]:p-1.5!"
                        >
                            <Link
                                href={uploadTor()}
                                aria-label={name}
                                onClick={() => setOpenMobile(false)}
                                prefetch
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="gap-5 py-5">
                <NavMain label="Workspace" items={mainNavItems} />
                {adminNavItems.length > 0 && (
                    <NavMain label="Management" items={adminNavItems} />
                )}
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
