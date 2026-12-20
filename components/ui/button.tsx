import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition disabled:opacity-50 px-4 h-10",
  {
    variants: {
      variant: {
        default: "bg-orange-500 text-black hover:bg-orange-400",
        outline: "border border-white/20 bg-white/5 hover:bg-white/10",
        ghost: "hover:bg-white/10",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  variant,
  className,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      className={twMerge(buttonVariants({ variant }), className)}
      {...props}
    />
  );
}
