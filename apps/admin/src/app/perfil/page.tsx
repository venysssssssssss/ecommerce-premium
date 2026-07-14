'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Camera, Loader2, Save, Lock, User } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/hooks/useToast';

interface ProfileData {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar_url: string | null;
  is_active: boolean;
}

export default function PerfilPage() {
  const toast = useToast();
  const { user, refreshSession } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const { data, isLoading, refetch } = useQuery<{ data: ProfileData }>({
    queryKey: ['admin', 'profile'],
    queryFn: () => api.get('/admin/profile'),
  });

  const profile = data?.data;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setEmail(profile.email);
      setPhone(profile.phone || '');
    }
  }, [profile]);

  function markDirty() { setDirty(true); }

  const updateProfile = useMutation<{ data: ProfileData }, Error, { name?: string; email?: string; phone?: string }>({
    mutationFn: (body) => api.patch('/admin/profile', body),
    onSuccess: () => {
      toast.success('Perfil atualizado com sucesso.');
      setDirty(false);
      refetch();
      refreshSession();
    },
    onError: (err) => toast.error(err.message),
  });

  const changePassword = useMutation<{ message: string }, Error, { current_password: string; new_password: string }>({
    mutationFn: (body) => api.post('/admin/profile/change-password', body),
    onSuccess: () => {
      toast.success('Senha alterada com sucesso.');
      setCurrentPassword('');
      setNewPassword('');
    },
    onError: (err) => toast.error(err.message),
  });

  const uploadAvatar = useMutation<{ data: { avatar_url: string } }, Error, File>({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.upload('/admin/profile/avatar', formData);
    },
    onSuccess: (res) => {
      toast.success('Foto de perfil atualizada.');
      setAvatarPreview(null);
      refetch();
      refreshSession();
    },
    onError: (err) => toast.error(err.message),
  });

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione uma imagem válida.');
      return;
    }
    setAvatarPreview(URL.createObjectURL(file));
    uploadAvatar.mutate(file);
  }

  function handleSaveProfile() {
    updateProfile.mutate({ name, email, phone });
  }

  function handleChangePassword() {
    if (!currentPassword || !newPassword) {
      toast.error('Preencha a senha atual e a nova senha.');
      return;
    }
    if (newPassword.length < 8) {
      toast.error('A nova senha deve ter no mínimo 8 caracteres.');
      return;
    }
    changePassword.mutate({ current_password: currentPassword, new_password: newPassword });
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-green-700" />
      </div>
    );
  }

  const avatarSrc = avatarPreview || profile?.avatar_url;

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow">Minha conta</span>
        <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink-950">
          Perfil
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Gerencie suas informações pessoais, foto e senha.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Avatar */}
        <div className="card-admin p-6 lg:col-span-1">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <Camera className="h-4 w-4 text-green-700" /> Foto
          </h2>
          <div className="flex flex-col items-center gap-4">
            <div className="relative">
              <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-full bg-ink-100 ring-2 ring-green-200">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt="Avatar"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-16 w-16 text-ink-400" strokeWidth={1.5} />
                )}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadAvatar.isPending}
                className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-green-600 text-white shadow-md transition-colors hover:bg-green-700 disabled:opacity-50"
              >
                {uploadAvatar.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileSelect}
            />
            <p className="text-xs text-ink-400 text-center">
              Clique no botão para alterar sua foto de perfil.
            </p>
          </div>
        </div>

        {/* Profile form */}
        <div className="card-admin p-6 lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <User className="h-4 w-4 text-green-700" /> Informações pessoais
          </h2>
          <div className="space-y-4">
            <div>
              <label className="label-block" htmlFor="profile-name">Nome</label>
              <input
                id="profile-name"
                className="input-admin w-full"
                value={name}
                onChange={(e) => { setName(e.target.value); markDirty(); }}
              />
            </div>
            <div>
              <label className="label-block" htmlFor="profile-email">Email</label>
              <input
                id="profile-email"
                type="email"
                className="input-admin w-full"
                value={email}
                onChange={(e) => { setEmail(e.target.value); markDirty(); }}
              />
            </div>
            <div>
              <label className="label-block" htmlFor="profile-phone">Telefone</label>
              <input
                id="profile-phone"
                className="input-admin w-full"
                value={phone}
                onChange={(e) => { setPhone(e.target.value); markDirty(); }}
              />
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={!dirty || updateProfile.isPending}
                className="btn-primary inline-flex items-center gap-2"
              >
                {updateProfile.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Salvar alterações
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Change password */}
      <div className="card-admin p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Lock className="h-4 w-4 text-green-700" /> Alterar senha
        </h2>
        <div className="max-w-md space-y-4">
          <div>
            <label className="label-block" htmlFor="current-password">Senha atual</label>
            <input
              id="current-password"
              type="password"
              className="input-admin w-full"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="label-block" htmlFor="new-password">Nova senha</label>
            <input
              id="new-password"
              type="password"
              className="input-admin w-full"
              placeholder="Mínimo 8 caracteres"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleChangePassword}
              disabled={changePassword.isPending}
              className="btn-primary inline-flex items-center gap-2"
            >
              {changePassword.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              Alterar senha
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
