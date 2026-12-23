import { cn } from '@/lib/utils';

export default function AppLogoIcon({ className }: { className?: string }) {
    return (
        <span className={cn('relative inline-block shrink-0', className)}>
            <img
                src="/authenticator-icon.svg"
                alt=""
                className="absolute inset-0 size-full object-contain dark:hidden"
            />
            <img
                src="/authenticator-icon-light.svg"
                alt=""
                className="absolute inset-0 hidden size-full object-contain dark:block"
            />
        </span>
    );
}
