import React from 'react';
import Svg, { Path, Circle, Rect, Polyline, Line } from 'react-native-svg';

export interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export const ShieldIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#FFFFFF',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2.5L4.5 5.8V11.5C4.5 16.5 7.7 20.9 12 22C16.3 20.9 19.5 16.5 19.5 11.5V5.8L12 2.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <Path
      d="M9 12.2L11.1 14.3L15.3 9.8"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const BackupIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#FFFFFF',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 16V4M12 4L7.5 8.5M12 4L16.5 8.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M4 15.5V18C4 19.6569 5.34315 21 7 21H17C18.6569 21 20 19.6569 20 18V15.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const RestoreIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#FFFFFF',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 12A8.5 8.5 0 1 0 6 5.9L3.5 8.2"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Polyline
      points="3.5 3.5 3.5 8.2 8.2 8.2"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 8V12.5L15 14"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const SunIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#111318',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="4" stroke={color} strokeWidth={strokeWidth} />
    <Line
      x1="12"
      y1="2.5"
      x2="12"
      y2="5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="12"
      y1="19"
      x2="12"
      y2="21.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="2.5"
      y1="12"
      x2="5"
      y2="12"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="19"
      y1="12"
      x2="21.5"
      y2="12"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="5.3"
      y1="5.3"
      x2="7.1"
      y2="7.1"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="16.9"
      y1="16.9"
      x2="18.7"
      y2="18.7"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="18.7"
      y1="5.3"
      x2="16.9"
      y2="7.1"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="7.1"
      y1="16.9"
      x2="5.3"
      y2="18.7"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const MoonIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#F5F7FA',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5A8.5 8.5 0 1 0 20.5 14.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const BackIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#111318',
  strokeWidth = 2.2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M15 5L8 12L15 19"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const StorageIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="3.5"
      y="4.5"
      width="17"
      height="6"
      rx="2.5"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Rect
      x="3.5"
      y="13.5"
      width="17"
      height="6"
      rx="2.5"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Circle cx="7.5" cy="7.5" r="1" fill={color} />
    <Circle cx="7.5" cy="16.5" r="1" fill={color} />
  </Svg>
);

export const UsbIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#111318',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="7"
      y="9"
      width="10"
      height="11"
      rx="3"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Path
      d="M9 9V4.5C9 4 9.4 3.5 10 3.5H14C14.6 3.5 15 4 15 4.5V9"
      stroke={color}
      strokeWidth={strokeWidth}
    />
  </Svg>
);

export const ZipIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#111318',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6 3.5H14L19 8.5V19.5C19 20.3 18.3 21 17.5 21H6.5C5.7 21 5 20.3 5 19.5V5C5 4.2 5.4 3.5 6 3.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <Line
      x1="11"
      y1="8"
      x2="11"
      y2="16"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeDasharray="2 2"
      strokeLinecap="round"
    />
  </Svg>
);

export const FolderIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#111318',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.5 6.5C3.5 5.4 4.4 4.5 5.5 4.5H9.5L11.5 6.8H18.5C19.6 6.8 20.5 7.7 20.5 8.8V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5V6.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </Svg>
);

export const LockIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#111318',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="5"
      y="10.5"
      width="14"
      height="10"
      rx="3"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Path
      d="M8.5 10.5V7.5A3.5 3.5 0 0 1 15.5 7.5V10.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const ContactsIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="8.5" r="3.5" stroke={color} strokeWidth={strokeWidth} />
    <Path
      d="M5 19.5C5.8 16.2 8.5 14.5 12 14.5C15.5 14.5 18.2 16.2 19 19.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const SmsIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 6.5C4.5 5.4 5.4 4.5 6.5 4.5H17.5C18.6 4.5 19.5 5.4 19.5 6.5V14.5C19.5 15.6 18.6 16.5 17.5 16.5H9L5 20V16.5H6.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const CallIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.5 4.5H9.5L11 9L8.8 10.5C9.8 12.6 11.4 14.2 13.5 15.2L15 13L19.5 14.5V17.5C19.5 18.6 18.6 19.5 17.5 19.5C10.3 19.5 4.5 13.7 4.5 6.5C4.5 5.4 5.4 4.5 6.5 4.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const AppsIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="4"
      y="4"
      width="6.5"
      height="6.5"
      rx="2"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Rect
      x="13.5"
      y="4"
      width="6.5"
      height="6.5"
      rx="2"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Rect
      x="4"
      y="13.5"
      width="6.5"
      height="6.5"
      rx="2"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Rect
      x="13.5"
      y="13.5"
      width="6.5"
      height="6.5"
      rx="2"
      stroke={color}
      strokeWidth={strokeWidth}
    />
  </Svg>
);

export const MediaIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="3.5"
      y="4.5"
      width="17"
      height="15"
      rx="3"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Circle cx="9" cy="9.5" r="1.5" fill={color} />
    <Path
      d="M4.5 17L9.5 12.5L13 15.5L16 12.8L19.5 16.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const DocsIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6.5 3.5H14L18.5 8V19C18.5 19.8 17.8 20.5 17 20.5H6.5C5.7 20.5 5 19.8 5 19V5C5 4.2 5.7 3.5 6.5 3.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <Line
      x1="8.5"
      y1="12"
      x2="15"
      y2="12"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="8.5"
      y1="15.5"
      x2="13"
      y2="15.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const CheckIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#FFFFFF',
  strokeWidth = 2.5,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="5 12.5 10 17.5 19 7.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#636875',
  strokeWidth = 2.2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9 5L16 12L9 19"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const SdCardIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7 3.5H15L19 7.5V19C19 19.8 18.3 20.5 17.5 20.5H6.5C5.7 20.5 5 19.8 5 19V5.5C5 4.4 5.9 3.5 7 3.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <Line
      x1="9"
      y1="7"
      x2="9"
      y2="10"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="12"
      y1="7"
      x2="12"
      y2="10"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="15"
      y1="7"
      x2="15"
      y2="10"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const PhoneIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect
      x="6.5"
      y="2.5"
      width="11"
      height="19"
      rx="3"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Line
      x1="10.5"
      y1="18.2"
      x2="13.5"
      y2="18.2"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);

export const RefreshIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#636875',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 12A8 8 0 1 1 17.6 6.3L20 8.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Polyline
      points="20 4 20 8.5 15.5 8.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const AudioIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#C4002B',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M9 18V6L19 4V16"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="6.5" cy="18" r="2.5" stroke={color} strokeWidth={strokeWidth} />
    <Circle
      cx="16.5"
      cy="16"
      r="2.5"
      stroke={color}
      strokeWidth={strokeWidth}
    />
  </Svg>
);

export const WifiIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#2563EB',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 9.5C8.8 5.5 15.2 5.5 19.5 9.5"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Path
      d="M7.5 13C10 10.5 14 10.5 16.5 13"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Circle cx="12" cy="17.2" r="1.4" fill={color} />
  </Svg>
);

export const ShareIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#111318',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="18" cy="5.5" r="2.5" stroke={color} strokeWidth={strokeWidth} />
    <Circle cx="6" cy="12" r="2.5" stroke={color} strokeWidth={strokeWidth} />
    <Circle
      cx="18"
      cy="18.5"
      r="2.5"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Line
      x1="8.2"
      y1="10.8"
      x2="15.8"
      y2="6.7"
      stroke={color}
      strokeWidth={strokeWidth}
    />
    <Line
      x1="8.2"
      y1="13.2"
      x2="15.8"
      y2="17.3"
      stroke={color}
      strokeWidth={strokeWidth}
    />
  </Svg>
);

export const TrashIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#DC2626',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 7H20"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Path
      d="M9 4.5H15"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Path
      d="M6.5 7L7.4 19C7.5 20.1 8.4 21 9.5 21H14.5C15.6 21 16.5 20.1 16.6 19L17.5 7"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </Svg>
);

export const BoltIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#D97706',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M13 2.5L4.5 13.5H11.5L10.5 21.5L19.5 10.5H12.5L13 2.5Z"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </Svg>
);

export const MoreIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#6B7280',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="5.5" r="1.7" fill={color} />
    <Circle cx="12" cy="12" r="1.7" fill={color} />
    <Circle cx="12" cy="18.5" r="1.7" fill={color} />
  </Svg>
);

export const InfoIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#6B7280',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={strokeWidth} />
    <Line
      x1="12"
      y1="11"
      x2="12"
      y2="16"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Circle cx="12" cy="8" r="1" fill={color} />
  </Svg>
);

export const CloseIcon: React.FC<IconProps> = ({
  size = 18,
  color = '#6B7280',
  strokeWidth = 2,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Line
      x1="6"
      y1="6"
      x2="18"
      y2="18"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <Line
      x1="18"
      y1="6"
      x2="6"
      y2="18"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </Svg>
);
