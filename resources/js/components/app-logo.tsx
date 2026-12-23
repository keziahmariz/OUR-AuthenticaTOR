import { usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    const { name } = usePage().props;

    return (
        <>
            <AppLogoIcon className="size-8 group-data-[collapsible=icon]:size-5" />
            <span className="truncate text-sm font-bold tracking-tight text-sidebar-accent-foreground">
                {name}
            </span>
        </>
    );
}
