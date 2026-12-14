import { useMemo, useState, useEffect } from "react";
import { ArrowUpRight, BookmarkPlus, Repeat, X } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import SModal from "../ui/SModal";
import { Select, SelectItem } from "@heroui/select";
import { Input, Textarea } from "@heroui/input";
import { Card } from "@heroui/card";
import { Button } from "@heroui/button";
import { Checkbox } from "@heroui/checkbox";
import { Tabs, Tab } from "@heroui/tabs";
import { Alert } from "@heroui/alert";
import SInput from "../ui/SInput";
import { handleSteemError } from "@/utils/steemApiError";
import { steemApi } from "@/libs/steem";
import { useSession } from "next-auth/react";
import { useAppDispatch, useAppSelector } from "@/hooks/redux/store";
import { ExchangeValidationWarning } from "./ExchangeValidationWarning";
import {
  checkExchangeStatus,
  createFuseInstance,
  getWarningType,
} from "@/utils/exchangeValidationUtils";
import { addLoginHandler } from "@/hooks/redux/reducers/LoginReducer";
import { normalizeUsername } from "@/utils/editor";
import { useAccountsContext } from "../auth/AccountsContext";
import { validateAccountName, validateMemoField } from "@/utils/chainValidation";
import {
  applyConvert,
  applyTransfer,
  formatAmount,
  parseAmount,
  roundAmount,
  validateAmount,
  validateMemoLength,
  type WalletCurrency,
} from "@/utils/wallet";
import {
  readSavedRecipients,
  removeRecipient,
  saveRecipient,
  type SavedRecipient,
} from "@/utils/addressBook";

interface TransferModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  initialRecipient?: string;
  initialCurrency: Currencies;
}

type Currencies = WalletCurrency;

const EMPTY_VALIDATION = {
  transferChecks: {
    isVerifiedAccount: false,
    isSuspiciousAccount: false,
    exchangeValidation: false,
  },
  similarityPercentage: 0,
  similarAccountName: null as string | null,
};

export const TransferModal = ({
  isOpen,
  onOpenChange,
  initialRecipient,
  initialCurrency,
}: TransferModalProps) => {
  const { data: session } = useSession();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const lognData = useAppSelector((s) => s.loginReducer.value);
  const owner = session?.user?.name ?? "";

  const [recipient, setRecipient] = useState("");
  const [savingRecipient, setSavingRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currencies>(initialCurrency);
  const [memo, setMemo] = useState("");
  const [convertAmount, setConvertAmount] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [warnCheck, setWarnCheck] = useState(false);
  const [confirmSaving, setConfirmSaving] = useState(false);
  const [confirmConvert, setConfirmConvert] = useState(false);
  const [validationResult, setValidationResult] = useState(EMPTY_VALIDATION);
  const [saved, setSaved] = useState<SavedRecipient[]>([]);
  const { authenticateOperation } = useAccountsContext();
  const fuse = useMemo(() => createFuseInstance(), []);

  // One reset for every open, so a failed attempt never leaves the next one
  // pre-filled with the previous amount or memo.
  useEffect(() => {
    if (!isOpen) return;
    setRecipient(normalizeUsername(initialRecipient ?? ""));
    setSavingRecipient(normalizeUsername(initialRecipient ?? owner));
    setCurrency(initialCurrency);
    setAmount("");
    setMemo("");
    setConvertAmount("");
    setConfirmTransfer(false);
    setConfirmSaving(false);
    setConfirmConvert(false);
    setWarnCheck(false);
    setValidationResult(EMPTY_VALIDATION);
    setSaved(owner ? readSavedRecipients(owner) : []);
  }, [isOpen, initialRecipient, initialCurrency, owner]);

  const availableBalance = Number(
    currency === "STEEM" ? lognData?.balance_steem : lognData?.balance_sbd,
  );
  const sbdBalance = Number(lognData?.balance_sbd ?? 0);

  const recipientError = recipient
    ? validateAccountName(normalizeUsername(recipient))
    : null;
  const savingsRecipientError = savingRecipient
    ? validateAccountName(normalizeUsername(savingRecipient))
    : null;
  const amountError = amount
    ? validateAmount(amount, availableBalance, currency)
    : null;
  const convertError = convertAmount
    ? validateAmount(convertAmount, sbdBalance, "SBD")
    : null;

  // `validateMemoField` inspects long tokens with PrivateKey.from, which throws
  // on garbage — a crash while typing is not an acceptable failure mode.
  const memoWarning = useMemo(() => {
    if (!memo) return null;
    try {
      return validateMemoField(memo, owner, undefined);
    } catch {
      return null;
    }
  }, [memo, owner]);
  const memoError = validateMemoLength(memo) ?? memoWarning;

  const handleRecipientChange = (value: string) => {
    setRecipient(value);
    setConfirmTransfer(false);
    if (warningType) setWarnCheck(false);
    setValidationResult(
      value.trim() ? checkExchangeStatus(value, fuse) : EMPTY_VALIDATION,
    );
  };

  const warningType = getWarningType(validationResult.transferChecks);

  const transferBlocked =
    !recipient ||
    !!recipientError ||
    !amount ||
    !!amountError ||
    !!memoError ||
    !confirmTransfer ||
    (!!warningType && !warnCheck) ||
    (warningType === "verified" && !memo);

  const savingsBlocked =
    !savingRecipient ||
    !!savingsRecipientError ||
    !amount ||
    !!amountError ||
    !confirmSaving;

  const convertBlocked = !convertAmount || !!convertError || !confirmConvert;

  const handleSaveRecipient = () => {
    const name = normalizeUsername(recipient);
    if (!owner || !name || recipientError) return;
    setSaved(saveRecipient(owner, name, memo));
    setConfirmTransfer(false);
    toast.success(`Saved @${name}`, {
      description: memo
        ? "Account and memo are ready for the next transfer."
        : "Account is ready for the next transfer.",
    });
  };

  const applySaved = (entry: SavedRecipient) => {
    setRecipient(entry.account);
    if (entry.memo) setMemo(entry.memo);
    setConfirmTransfer(false);
    setValidationResult(checkExchangeStatus(entry.account, fuse));
  };

  const handleTransfer = async (toSavings = false) => {
    const target = normalizeUsername(
      toSavings ? savingRecipient : recipient,
    );
    const value = roundAmount(parseAmount(amount) ?? 0);
    if (!target || value <= 0) return;

    setIsPending(true);
    let done = false;
    try {
      await handleSteemError(async () => {
        const { key, useKeychain } = await authenticateOperation("active");
        await steemApi.transfer(
          owner,
          target,
          `${value.toFixed(3)} ${currency}`,
          memo,
          toSavings,
          key,
          useKeychain,
        );

        // Optimistic: liquid balance drops now, and savings only grow when the
        // destination is this account. router.refresh() replaces this with the
        // SDS numbers a moment later.
        dispatch(
          addLoginHandler(
            applyTransfer(lognData, {
              amount: value,
              currency,
              toSavings,
              targetIsSelf: toSavings && target === normalizeUsername(owner),
            }),
          ),
        );

        toast.success(toSavings ? "Transfer to Savings" : "Transfer Initiated", {
          description: toSavings
            ? `Moving ${value.toFixed(3)} ${currency} to savings`
            : `Sending ${value.toFixed(3)} ${currency} to @${target}`,
        });
        done = true;
      });
    } catch {
      // handleSteemError already surfaced the reason; keep the form open.
      return;
    } finally {
      setIsPending(false);
    }

    if (!done) return;
    onOpenChange(false);
    router.refresh();
  };

  const handleConvert = async () => {
    const value = roundAmount(parseAmount(convertAmount) ?? 0);
    if (value <= 0) return;

    setIsPending(true);
    let done = false;
    try {
      await handleSteemError(async () => {
        const { key, useKeychain } = await authenticateOperation("active");
        await steemApi.convertSBDToSteem(
          owner,
          `${value.toFixed(3)} SBD`,
          key,
          useKeychain,
        );

        dispatch(addLoginHandler(applyConvert(lognData, value)));

        toast.success("Conversion Initiated", {
          description: `Converting ${value.toFixed(3)} SBD to STEEM`,
        });
        done = true;
      });
    } catch {
      return;
    } finally {
      setIsPending(false);
    }

    if (!done) return;
    onOpenChange(false);
    router.refresh();
  };

  return (
    <SModal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={() => (
        <div className="flex flex-row gap-2 items-center">
          <ArrowUpRight size={20} className="text-primary" />
          <p>Wallet Operations</p>
        </div>
      )}
      size="lg"
    >
      {() => (
        <div className="flex flex-col gap-4">
          <Card
            fullWidth
            isPressable
            shadow="none"
            className="p-4 rounded-lg bg-primary/10 border border-primary-200"
            onPress={() => {
              setAmount(availableBalance.toFixed(3));
              if (currency === "SBD")
                setConvertAmount(availableBalance.toFixed(3));
            }}
          >
            <p className="text-sm text-muted mb-1">Available Balance</p>
            <p className="text-2xl font-bold">
              {formatAmount(availableBalance)} {currency}
            </p>
          </Card>

          <Tabs
            isDisabled={isPending}
            defaultSelectedKey="transfer"
            fullWidth
            color="primary"
            onSelectionChange={(key) => {
              if (key === "convert") setCurrency("SBD");
            }}
            classNames={{ panel: "p-0" }}
          >
            <Tab key="transfer" title="Transfer">
              <div className="flex flex-col gap-4">
                <Input
                  id="from"
                  value={owner}
                  isDisabled
                  label="From"
                  labelPlacement="outside-top"
                  autoCapitalize="off"
                />

                <div className="flex items-end gap-2">
                  <div className="flex-1 min-w-0">
                    <SInput
                      id="recipient"
                      placeholder="Username"
                      value={recipient}
                      onValueChange={handleRecipientChange}
                      label="To"
                      labelPlacement="outside-top"
                      isRequired
                      autoCapitalize="off"
                      isDisabled={isPending}
                      isInvalid={!!recipientError}
                      errorMessage={recipientError ?? undefined}
                    />
                  </div>
                  <Button
                    isIconOnly
                    variant="flat"
                    aria-label="Save recipient and memo"
                    title="Save recipient and memo"
                    className="shrink-0 mb-0.5"
                    isDisabled={
                      isPending || !recipient || !!recipientError || !!memoError
                    }
                    onPress={handleSaveRecipient}
                  >
                    <BookmarkPlus size={16} />
                  </Button>
                </div>

                {saved.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-default-400">
                      Saved recipients
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {saved.map((entry) => (
                        <span
                          key={entry.account}
                          className="inline-flex max-w-full items-center gap-0.5 rounded-full border border-default-200 bg-default-50 dark:bg-default-50/10 pl-2 pr-0.5"
                        >
                          <button
                            type="button"
                            className="truncate text-[11px] font-semibold hover:text-primary"
                            title={entry.memo || `@${entry.account}`}
                            onClick={() => applySaved(entry)}
                          >
                            @{entry.account}
                          </button>
                          <Button
                            isIconOnly
                            size="sm"
                            variant="light"
                            className="h-6 min-w-6 w-6"
                            aria-label={`Remove @${entry.account} from saved recipients`}
                            onPress={() =>
                              setSaved(removeRecipient(owner, entry.account))
                            }
                          >
                            <X size={12} />
                          </Button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    id="amount"
                    type="number"
                    step="0.001"
                    min="0"
                    inputMode="decimal"
                    placeholder="0.000"
                    value={amount}
                    onValueChange={setAmount}
                    label="Amount"
                    labelPlacement="outside-top"
                    isDisabled={isPending}
                    isInvalid={!!amountError}
                    errorMessage={amountError ?? undefined}
                  />

                  <Select
                    selectedKeys={[currency]}
                    onSelectionChange={(key) => {
                      setCurrency(key.currentKey?.toString() as Currencies);
                      setAmount("");
                    }}
                    disallowEmptySelection
                    isDisabled={isPending}
                    label="Currency"
                    labelPlacement="outside"
                    selectionMode="single"
                  >
                    <SelectItem key="STEEM">STEEM</SelectItem>
                    <SelectItem key="SBD">SBD</SelectItem>
                  </Select>
                </div>

                <Textarea
                  value={memo}
                  onValueChange={setMemo}
                  label="Memo (Optional)"
                  labelPlacement="outside"
                  placeholder="Enter memo..."
                  classNames={{ input: "resize-y min-h-40px" }}
                  rows={2}
                  isClearable
                  autoCapitalize="off"
                  isDisabled={isPending}
                  isInvalid={!!memoError}
                  errorMessage={memoError ?? undefined}
                />

                {warningType && (
                  <>
                    <ExchangeValidationWarning
                      warningType={warningType}
                      similarityPercentage={validationResult.similarityPercentage}
                      similarAccountName={validationResult.similarAccountName}
                      currency={currency}
                    />

                    <Checkbox
                      size="md"
                      isSelected={warnCheck}
                      isDisabled={isPending || transferBlocked}
                      onValueChange={(v) => {
                        setWarnCheck(v);
                        if (!v && confirmTransfer) setConfirmTransfer(false);
                      }}
                    >
                      I have read and understood the above warnings
                    </Checkbox>
                  </>
                )}

                <Checkbox
                  isDisabled={isPending || transferBlocked}
                  isSelected={confirmTransfer}
                  onValueChange={setConfirmTransfer}
                >
                  Confirm Transfer
                </Checkbox>

                <Button
                  onPress={() => handleTransfer(false)}
                  className="w-full"
                  variant="flat"
                  color="primary"
                  isLoading={isPending}
                  isDisabled={transferBlocked}
                >
                  Transfer
                </Button>
              </div>
            </Tab>

            <Tab key="savings" title="To Savings">
              <div className="flex flex-col gap-4">
                <Alert
                  color="primary"
                  classNames={{ title: "font-semibold pb-2" }}
                  variant="faded"
                  title="About Savings"
                  description={
                    <p className="text-muted">
                      Funds in savings have a 3-day withdrawal period for added
                      security.
                    </p>
                  }
                />

                <SInput
                  id="savings-recipient"
                  placeholder="Username"
                  value={savingRecipient}
                  onValueChange={(value) => {
                    setSavingRecipient(value);
                    setConfirmSaving(false);
                  }}
                  label="To"
                  labelPlacement="outside-top"
                  isRequired
                  autoCapitalize="off"
                  isDisabled={isPending}
                  isInvalid={!!savingsRecipientError}
                  errorMessage={savingsRecipientError ?? undefined}
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    id="savings-amount"
                    type="number"
                    step="0.001"
                    min="0"
                    inputMode="decimal"
                    placeholder="0.000"
                    value={amount}
                    onValueChange={setAmount}
                    label="Amount"
                    labelPlacement="outside-top"
                    isDisabled={isPending}
                    isInvalid={!!amountError}
                    errorMessage={amountError ?? undefined}
                  />

                  <Select
                    selectedKeys={[currency]}
                    onSelectionChange={(key) =>
                      setCurrency(key.currentKey?.toString() as Currencies)
                    }
                    disallowEmptySelection
                    isDisabled={isPending}
                    label="Currency"
                    labelPlacement="outside"
                    selectionMode="single"
                  >
                    <SelectItem key="STEEM">STEEM</SelectItem>
                    <SelectItem key="SBD">SBD</SelectItem>
                  </Select>
                </div>

                <Checkbox
                  isDisabled={isPending || savingsBlocked}
                  isSelected={confirmSaving}
                  onValueChange={setConfirmSaving}
                >
                  Confirm Transfer
                </Checkbox>

                <Button
                  onPress={() => handleTransfer(true)}
                  className="w-full"
                  isDisabled={savingsBlocked}
                  variant="flat"
                  color="primary"
                  isLoading={isPending}
                >
                  Transfer to Savings
                </Button>
              </div>
            </Tab>

            <Tab key="convert" title="Convert SBD">
              <div className="flex flex-col gap-4">
                <Alert
                  color="primary"
                  classNames={{ title: "font-semibold pb-2" }}
                  variant="faded"
                  title="SBD Conversion"
                  description={
                    <p className="text-muted">
                      Convert SBD to STEEM. Takes ~3.5 days to complete at
                      market price.
                    </p>
                  }
                />
                <Input
                  id="convert-amount"
                  type="number"
                  step="0.001"
                  min="0"
                  inputMode="decimal"
                  placeholder="0.000"
                  value={convertAmount}
                  onValueChange={setConvertAmount}
                  label="Amount (SBD)"
                  labelPlacement="outside-top"
                  isDisabled={isPending}
                  isInvalid={!!convertError}
                  errorMessage={convertError ?? undefined}
                />

                <Checkbox
                  isDisabled={isPending || convertBlocked}
                  isSelected={confirmConvert}
                  onValueChange={setConfirmConvert}
                >
                  Confirm Convert
                </Checkbox>

                <Button
                  onPress={handleConvert}
                  className="w-full"
                  isDisabled={convertBlocked}
                  variant="flat"
                  color="primary"
                  isLoading={isPending}
                >
                  <Repeat className="mr-2 h-4 w-4" />
                  Convert SBD
                </Button>
              </div>
            </Tab>
          </Tabs>
        </div>
      )}
    </SModal>
  );
};
