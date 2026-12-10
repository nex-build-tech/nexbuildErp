// Import Dependencies
import { FormEvent, useEffect, useMemo, useState } from "react";
import { PhoneIcon, XMarkIcon } from "@heroicons/react/20/solid";
import {
  CameraIcon,
  EnvelopeIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import { HiPencil } from "react-icons/hi";
import { toast } from "sonner";

// Local Imports
import { Avatar, Button, Input, Upload } from "@/components/ui";
import { useAuthContext } from "@/app/contexts/auth/context";
import axios from "@/utils/axios";

// ----------------------------------------------------------------------

export default function General() {
  const { user, refreshUser } = useAuthContext();

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const roleName =
    typeof user?.role === "object"
      ? user?.role?.name || user?.role?.code || ""
      : user?.role || "";

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || "");
      setPhone(user.phone || "");
      setEmail(user.email || "");
      setAvatarFile(null);
      setRemovePhoto(false);
    }
  }, [user]);

  const previewUrl = useMemo(() => {
    if (!avatarFile) return null;
    return URL.createObjectURL(avatarFile);
  }, [avatarFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const displayedAvatarSrc = removePhoto
    ? undefined
    : previewUrl || user?.avatarUrl || undefined;

  const initials = (fullName || user?.fullName || user?.username || "U")
    .split(" ")
    .filter(Boolean)
    .map((n: string) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleFileSelect = (files: File[]) => {
    const file = files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
      toast.error("Please select a PNG, JPG, or WEBP image.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Profile photo must be smaller than 3 MB.");
      return;
    }
    setAvatarFile(file);
    setRemovePhoto(false);
  };

  const handleCancel = () => {
    setFullName(user?.fullName || "");
    setPhone(user?.phone || "");
    setEmail(user?.email || "");
    setAvatarFile(null);
    setRemovePhoto(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      toast.error("Please enter your name (at least 2 characters).");
      return;
    }
    if (trimmedPhone.length < 8) {
      toast.error("Please enter a valid mobile number.");
      return;
    }
    if (!trimmedEmail.includes("@")) {
      toast.error("Please enter a valid email address.");
      return;
    }

    setSaving(true);
    try {
      let nextAvatarUrl: string | undefined = removePhoto ? "" : undefined;

      if (avatarFile) {
        const formData = new FormData();
        formData.append("file", avatarFile);
        const uploadRes = await axios.post("/auth/profile/avatar", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const uploadData = uploadRes.data?.data || uploadRes.data;
        if (uploadData?.avatarUrl) {
          nextAvatarUrl = uploadData.avatarUrl;
        }
      }

      await axios.patch("/auth/profile", {
        fullName: trimmedName,
        phone: trimmedPhone,
        email: trimmedEmail,
        ...(nextAvatarUrl !== undefined ? { avatarUrl: nextAvatarUrl } : {}),
      });

      await refreshUser();
      setAvatarFile(null);
      setRemovePhoto(false);
      toast.success("Profile updated successfully.");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (err instanceof Error ? err.message : "Failed to update profile.");
      toast.error(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <form onSubmit={handleSubmit} className="w-full max-w-3xl">
      <h5 className="dark:text-dark-50 text-lg font-medium text-gray-800">
        Profile
      </h5>
      <p className="dark:text-dark-200 mt-0.5 text-sm text-balance text-gray-500">
        Update your profile photo and account details.
      </p>
      <div className="dark:bg-dark-500 my-5 h-px bg-gray-200" />

      <div className="mt-4 flex flex-col space-y-2">
        <span className="dark:text-dark-100 text-sm font-medium text-gray-800">
          Profile Photo
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            size={20}
            src={displayedAvatarSrc}
            alt={fullName || user?.username || "Profile"}
            classNames={{
              root: "ring-primary-600 dark:ring-primary-500 dark:ring-offset-dark-700 rounded-xl ring-offset-[3px] ring-offset-white transition-all hover:ring-3",
              display:
                "rounded-xl !bg-[#c5a04e] !text-white font-bold text-xl",
              image: "object-cover",
            }}
            indicator={
              <div className="dark:bg-dark-700 absolute right-0 bottom-0 -m-1 flex items-center justify-center rounded-full bg-white shadow-sm">
                {avatarFile ? (
                  <Button
                    type="button"
                    onClick={() => setAvatarFile(null)}
                    isIcon
                    className="size-6 rounded-full"
                    title="Discard selected photo"
                  >
                    <XMarkIcon className="size-4" />
                  </Button>
                ) : (
                  <Upload
                    name="avatar"
                    onChange={handleFileSelect}
                    accept="image/png,image/jpeg,image/webp"
                  >
                    {({ ...props }) => (
                      <Button
                        type="button"
                        isIcon
                        className="size-6 rounded-full"
                        title="Upload profile photo"
                        {...props}
                      >
                        <HiPencil className="size-3.5" />
                      </Button>
                    )}
                  </Upload>
                )}
              </div>
            }
          >
            {initials}
          </Avatar>

          <div className="flex flex-wrap items-center gap-2">
            <Upload
              name="avatar-btn"
              onChange={handleFileSelect}
              accept="image/png,image/jpeg,image/webp"
            >
              {({ ...props }) => (
                <Button
                  type="button"
                  variant="outlined"
                  className="gap-1.5 text-xs"
                  {...props}
                >
                  <CameraIcon className="size-4" />
                  <span>{displayedAvatarSrc ? "Change Photo" : "Upload Photo"}</span>
                </Button>
              )}
            </Upload>
            {displayedAvatarSrc && (
              <Button
                type="button"
                variant="flat"
                color="error"
                className="text-xs"
                onClick={() => {
                  setAvatarFile(null);
                  setRemovePhoto(true);
                }}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
        <p className="text-xs text-gray-400 dark:text-dark-300">
          PNG, JPG, or WEBP up to 3 MB.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 [&_.prefix]:pointer-events-none">
        <Input
          label="Name"
          placeholder="Enter your name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="rounded-xl"
          prefix={<UserIcon className="size-4.5" />}
          required
        />
        <Input
          label="Mobile"
          placeholder="Enter mobile number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="rounded-xl"
          prefix={<PhoneIcon className="size-4.5" />}
          required
        />
        <Input
          label="Email"
          type="email"
          placeholder="Enter email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-xl"
          prefix={<EnvelopeIcon className="size-4.5" />}
          required
        />
        <Input
          label="Role"
          value={roleName}
          readOnly
          disabled
          className="rounded-xl cursor-not-allowed opacity-80"
          prefix={<ShieldCheckIcon className="size-4.5" />}
        />
      </div>

      <div className="mt-8 flex justify-end space-x-3">
        <Button
          type="button"
          className="min-w-[7rem]"
          onClick={handleCancel}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="min-w-[7rem]"
          color="primary"
          disabled={saving}
        >
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>

    <div className="my-8 h-px bg-gray-200 dark:bg-dark-500" />

    <form
      onSubmit={async (e: FormEvent) => {
        e.preventDefault();
        if (!currentPassword) {
          toast.error("Please enter your current password.");
          return;
        }
        if (newPassword.length < 6) {
          toast.error("New password must be at least 6 characters.");
          return;
        }
        if (newPassword !== confirmPassword) {
          toast.error("New password and confirm password do not match.");
          return;
        }
        setSavingPassword(true);
        try {
          await axios.post("/auth/password/change", {
            currentPassword,
            newPassword,
          });
          toast.success("Password updated successfully. You are still logged in.");
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
        } catch (err: any) {
          toast.error(
            err?.response?.data?.error?.message ||
              err?.response?.data?.message ||
              err?.message ||
              "Failed to update password.",
          );
        } finally {
          setSavingPassword(false);
        }
      }}
      className="w-full max-w-3xl 2xl:max-w-5xl"
    >
      <h5 className="text-lg font-medium text-gray-800 dark:text-dark-50">
        Update Password
      </h5>
      <p className="mt-0.5 text-sm text-gray-500 dark:text-dark-200">
        Change your account password while staying logged in.
      </p>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          type="password"
          label="Current Password"
          placeholder="Enter current password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="rounded-xl"
          required
        />
        <Input
          type="password"
          label="New Password"
          placeholder="Min 6 characters"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="rounded-xl"
          required
        />
        <Input
          type="password"
          label="Confirm Password"
          placeholder="Re-enter new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="rounded-xl"
          required
        />
      </div>
      <div className="mt-6 flex justify-end">
        <Button
          type="submit"
          className="min-w-[9rem]"
          color="primary"
          disabled={savingPassword}
        >
          {savingPassword ? "Updating..." : "Update Password"}
        </Button>
      </div>
    </form>
    </>
  );
}
