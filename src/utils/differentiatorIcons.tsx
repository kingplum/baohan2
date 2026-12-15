import {
  Award,
  BedDouble,
  Building2,
  Clock,
  Coffee,
  Compass,
  Heart,
  MapPin,
  Monitor,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Utensils,
  Waves,
  Wifi,
} from 'lucide-react';
import { DifferentiatorIconKey, MediaItem } from '../types/cms';
import { resolveMedia } from './storage';

export interface DifferentiatorIconOption {
  key: DifferentiatorIconKey;
  label: string;
}

export const DIFFERENTIATOR_ICON_OPTIONS: DifferentiatorIconOption[] = [
  { key: 'location', label: 'Vị trí / Bản đồ' },
  { key: 'room', label: 'Phòng nghỉ' },
  { key: 'dining', label: 'Ẩm thực' },
  { key: 'conference', label: 'Hội nghị / Sự kiện' },
  { key: 'waves', label: 'Vịnh biển' },
  { key: 'star', label: 'Đẳng cấp / Sao' },
  { key: 'award', label: 'Chứng nhận / Uy tín' },
  { key: 'sparkles', label: 'Sang trọng' },
  { key: 'coffee', label: 'Buffet / Cafe' },
  { key: 'wifi', label: 'Wi-Fi / Tiện nghi' },
  { key: 'clock', label: 'Phục vụ 24/7' },
  { key: 'shield', label: 'An toàn / Tin cậy' },
  { key: 'heart', label: 'Tận tâm' },
  { key: 'compass', label: 'Khám phá' },
  { key: 'building', label: 'Kiến trúc / Cơ sở' },
  { key: 'users', label: 'Đội ngũ / Gia đình' },
];

export function DifferentiatorIcon({
  iconKey,
  customIconMediaId,
  mediaLibrary,
  className = 'w-4 h-4',
}: {
  iconKey: DifferentiatorIconKey;
  customIconMediaId?: string;
  mediaLibrary: MediaItem[];
  className?: string;
}) {
  if (customIconMediaId) {
    const media = resolveMedia(mediaLibrary, customIconMediaId);
    if (media?.url) {
      return (
        <img
          src={media.url}
          alt={media.alt || 'Icon'}
          className={`${className} object-contain`}
        />
      );
    }
  }

  switch (iconKey) {
    case 'location':
      return <MapPin className={className} />;
    case 'room':
      return <BedDouble className={className} />;
    case 'dining':
      return <Utensils className={className} />;
    case 'conference':
      return <Monitor className={className} />;
    case 'waves':
      return <Waves className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'wifi':
      return <Wifi className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'users':
      return <Users className={className} />;
    default:
      return <MapPin className={className} />;
  }
}
