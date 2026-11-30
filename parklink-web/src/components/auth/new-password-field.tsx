import { Form, Input } from "antd";
import { strongPasswordRule } from "@/lib/password-policy";
import { PasswordRequirements } from "./password-requirements";

interface NewPasswordFieldProps {
  /** Form field name, e.g. "password" or "newPassword". */
  name: string;
  label: string;
  requiredMessage: string;
  placeholder?: string;
}

/**
 * A field where the user chooses a password: the shared strength rule plus a checklist that ticks as they type.
 * Used by sign-up, password reset and change password so the three always enforce the same policy.
 */
export function NewPasswordField({ name, label, requiredMessage, placeholder }: NewPasswordFieldProps) {
  return (
    <>
      <Form.Item label={label} name={name} rules={[{ required: true, message: requiredMessage }, strongPasswordRule]} className="!mb-2">
        <Input.Password placeholder={placeholder} autoComplete="new-password" maxLength={72} />
      </Form.Item>
      <Form.Item noStyle shouldUpdate={(previous, current) => previous[name] !== current[name]}>
        {({ getFieldValue }) => <PasswordRequirements password={(getFieldValue(name) as string | undefined) ?? ""} className="mb-6" />}
      </Form.Item>
    </>
  );
}
