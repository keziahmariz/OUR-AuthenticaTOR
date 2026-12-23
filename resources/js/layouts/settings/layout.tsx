import { Link, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAcademicPrograms } from '@/routes/academic-programs';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { edit as editSignatures } from '@/routes/signatures';
import { edit as editWelcomeContent } from '@/routes/welcome-content';
import type { NavItem } from '@/types';

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { can } = usePage().props;

    const { isCurrentOrParentUrl } = useCurrentUrl();

    const sidebarNavItems: NavItem[] = [
        {
            title: 'Profile',
            href: edit(),
        },
        {
            title: 'Security',
            href: editSecurity(),
        },
        {
            title: 'Appearance',
            href: editAppearance(),
        },
        ...(can.manageWelcomeContent
            ? [
                  {
                      title: 'Welcome content',
                      href: editWelcomeContent(),
                  },
              ]
            : []),
        ...(can.manageSignatures
            ? [
                  {
                      title: 'Signatures',
                      href: editSignatures(),
                  },
              ]
            : []),
        ...(can.manageAcademicPrograms
            ? [
                  {
                      title: 'Academic programs',
                      href: editAcademicPrograms(),
                  },
              ]
            : []),
    ];

    return (
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            <Heading
                title="Settings"
                description="Manage your profile and account settings"
            />

            <div className="flex flex-col lg:flex-row lg:items-start lg:gap-6">
                <aside className="w-full rounded-xl border bg-card p-2 shadow-xs lg:w-52 lg:shrink-0">
                    <nav
                        className="flex flex-wrap gap-1 lg:flex-col"
                        aria-label="Settings"
                    >
                        {sidebarNavItems.map((item) => {
                            const isActive = isCurrentOrParentUrl(item.href);

                            return (
                                <Button
                                    key={toUrl(item.href)}
                                    variant="ghost"
                                    asChild
                                    className={cn('justify-start', {
                                        'bg-accent font-semibold text-accent-foreground':
                                            isActive,
                                    })}
                                >
                                    <Link
                                        href={item.href}
                                        aria-current={
                                            isActive ? 'page' : undefined
                                        }
                                    >
                                        {item.title}
                                    </Link>
                                </Button>
                            );
                        })}
                    </nav>
                </aside>

                <Separator className="my-6 lg:hidden" />

                <div className="min-w-0 flex-1 rounded-xl border bg-card p-4 shadow-xs sm:p-6">
                    <section className="max-w-3xl space-y-10">
                        {children}
                    </section>
                </div>
            </div>
        </div>
    );
}
