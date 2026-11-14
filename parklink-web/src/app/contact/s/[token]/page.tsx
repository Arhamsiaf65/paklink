import ContactChat from "@/components/ContactChat";

export default async function ScannerContactPage({ params }: { params: Promise<{ token: string }> }) {
    const { token } = await params;
    return <ContactChat token={token} rolePath="s" />;
}
