import Image from 'next/image';
export default function Brand() {
  return (
    <div className="rock-brand">
      <Image src="/rock.svg" width={56} height={49} alt="" />
      <span>
        Rock <b>Interviews</b>
      </span>
    </div>
  );
}
