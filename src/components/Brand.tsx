import Image from 'next/image';
export default function Brand() {
  return (
    <div className="rock-brand">
      <Image src="/rock.svg" width={38} height={38} alt="" />
      Rock Interviews
    </div>
  );
}
