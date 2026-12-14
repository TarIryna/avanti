import Image from "next/image";
import { signIn } from "next-auth/react";
import GoogleIcon from "@/assets/icons/google.svg";
import { Button } from "@/components/ui";
import { useRouter } from "next/navigation";

const GoogleButton = ({ mode }) => {
  const { push } = useRouter();
  const text = mode === "login" ? "Логін" : "Ресєстрація";
  const onGoogleLogin = async () => {
    const result = await signIn("google");

    if (!result?.error) {
      push("/");
    } else {
      alert("Ошибка: " + result.error);
    }
  };

  return (
    <Button
      variant="secondary"
      fullWidth
      endIcon={<Image src={GoogleIcon} alt="" width={100} height={30} />}
      onClick={onGoogleLogin}
    >
      {`${text} через аккаунт Google`}
    </Button>
  );
};

export default GoogleButton;
