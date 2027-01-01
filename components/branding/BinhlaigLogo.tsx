import Image, { type ImageProps } from "next/image";

const LIGHT_LOGO = "/binhlaig-logo.webp";
const DARK_LOGO = "/bg_darkmode.png";

type Props = Omit<ImageProps, "src" | "className" | "priority" | "preload"> & {
  className?: string;
  priority?: boolean;
};

/** Uses the existing next-themes .dark class; works during SSR and on theme changes. */
export default function BinhlaigLogo({ className = "", priority, ...props }: Props) {
  return (
    <>
      <Image {...props} src={LIGHT_LOGO} className={`${className} dark:hidden!`} loading={priority ? "eager" : props.loading} />
      <Image {...props} src={DARK_LOGO} className={`${className} hidden! dark:block!`} loading={priority ? "eager" : props.loading} />
    </>
  );
}
