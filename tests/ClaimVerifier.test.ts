import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_POLICY = 101;
const ERR_INVALID_WEATHER_DATA = 102;
const ERR_CLAIM_ALREADY_EXISTS = 103;
const ERR_CLAIM_NOT_FOUND = 104;
const ERR_INVALID_THRESHOLD = 105;
const ERR_INVALID_AMOUNT = 106;
const ERR_INVALID_TIMESTAMP = 107;
const ERR_ORACLE_NOT_VERIFIED = 108;
const ERR_PAYOUT_FAILED = 109;
const ERR_INVALID_STATUS = 110;
const ERR_INVALID_EVENT_TYPE = 111;
const ERR_INVALID_FARMER = 112;
const ERR_INVALID_ORACLE = 113;
const ERR_CLAIM_EXPIRED = 114;
const ERR_INVALID_METRIC = 115;
const ERR_INVALID_REGION = 116;
const ERR_INVALID_CROP_TYPE = 117;
const ERR_MAX_CLAIMS_EXCEEDED = 118;
const ERR_INVALID_VERIFICATION_FEE = 119;
const ERR_INVALID_DISPUTE_PERIOD = 120;

interface Claim {
  policyId: number;
  farmer: string;
  claimedAmount: number;
  eventType: string;
  timestamp: number;
  status: string;
  weatherMetric: string;
  measuredValue: number;
  thresholdValue: number;
  region: string;
  cropType: string;
}

interface Dispute {
  disputant: string;
  reason: string;
  timestamp: number;
  resolved: boolean;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class ClaimVerifierMock {
  state: {
    nextClaimId: number;
    maxClaims: number;
    verificationFee: number;
    oracleContract: string | null;
    disputePeriod: number;
    admin: string;
    claims: Map<number, Claim>;
    claimDisputes: Map<number, Dispute>;
  } = {
    nextClaimId: 0,
    maxClaims: 10000,
    verificationFee: 500,
    oracleContract: null,
    disputePeriod: 144,
    admin: "ST1ADMIN",
    claims: new Map(),
    claimDisputes: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1FARMER";
  stxTransfers: Array<{ amount: number; from: string; to: string }> = [];
  mockPolicyCreator: Map<number, { eventType: string; cropType: string }> = new Map();
  mockWeatherOracle: Map<string, number> = new Map();

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextClaimId: 0,
      maxClaims: 10000,
      verificationFee: 500,
      oracleContract: null,
      disputePeriod: 144,
      admin: "ST1ADMIN",
      claims: new Map(),
      claimDisputes: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1FARMER";
    this.stxTransfers = [];
    this.mockPolicyCreator = new Map();
    this.mockWeatherOracle = new Map();
  }

  setOracleContract(contract: string): Result<boolean> {
    if (this.caller !== this.state.admin) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.oracleContract = contract;
    return { ok: true, value: true };
  }

  setVerificationFee(newFee: number): Result<boolean> {
    if (this.caller !== this.state.admin) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newFee <= 0) return { ok: false, value: ERR_INVALID_VERIFICATION_FEE };
    this.state.verificationFee = newFee;
    return { ok: true, value: true };
  }

  setDisputePeriod(newPeriod: number): Result<boolean> {
    if (this.caller !== this.state.admin) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newPeriod <= 0) return { ok: false, value: ERR_INVALID_DISPUTE_PERIOD };
    this.state.disputePeriod = newPeriod;
    return { ok: true, value: true };
  }

  setMaxClaims(newMax: number): Result<boolean> {
    if (this.caller !== this.state.admin) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newMax <= 0) return { ok: false, value: ERR_MAX_CLAIMS_EXCEEDED };
    this.state.maxClaims = newMax;
    return { ok: true, value: true };
  }

  submitClaim(
    policyId: number,
    claimedAmount: number,
    eventType: string,
    weatherMetric: string,
    measuredValue: number,
    thresholdValue: number,
    region: string,
    cropType: string
  ): Result<number> {
    if (this.state.nextClaimId >= this.state.maxClaims) return { ok: false, value: ERR_MAX_CLAIMS_EXCEEDED };
    if (policyId <= 0) return { ok: false, value: ERR_INVALID_POLICY };
    if (this.caller === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_FARMER };
    if (claimedAmount <= 0) return { ok: false, value: ERR_INVALID_AMOUNT };
    if (!["drought", "flood", "storm", "frost"].includes(eventType)) return { ok: false, value: ERR_INVALID_EVENT_TYPE };
    if (!["rainfall", "temperature", "wind_speed", "humidity"].includes(weatherMetric)) return { ok: false, value: ERR_INVALID_METRIC };
    if (thresholdValue <= 0) return { ok: false, value: ERR_INVALID_THRESHOLD };
    if (!region || region.length > 100) return { ok: false, value: ERR_INVALID_REGION };
    if (!cropType || cropType.length > 50) return { ok: false, value: ERR_INVALID_CROP_TYPE };

    this.stxTransfers.push({ amount: this.state.verificationFee, from: this.caller, to: "contract" });

    const id = this.state.nextClaimId;
    this.state.claims.set(id, {
      policyId,
      farmer: this.caller,
      claimedAmount,
      eventType,
      timestamp: this.blockHeight,
      status: "pending",
      weatherMetric,
      measuredValue,
      thresholdValue,
      region,
      cropType,
    });
    this.state.nextClaimId++;
    return { ok: true, value: id };
  }

  verifyClaim(claimId: number): Result<boolean> {
    const claim = this.state.claims.get(claimId);
    if (!claim) return { ok: false, value: ERR_CLAIM_NOT_FOUND };
    if (claim.status !== "pending") return { ok: false, value: ERR_INVALID_STATUS };
    if (this.caller !== this.state.oracleContract) return { ok: false, value: ERR_INVALID_ORACLE };
    if (this.blockHeight < claim.timestamp + this.state.disputePeriod) return { ok: false, value: ERR_CLAIM_EXPIRED };
    const policy = this.mockPolicyCreator.get(claim.policyId);
    if (!policy) return { ok: false, value: ERR_INVALID_POLICY };
    if (claim.eventType !== policy.eventType) return { ok: false, value: ERR_INVALID_EVENT_TYPE };
    if (claim.cropType !== policy.cropType) return { ok: false, value: ERR_INVALID_CROP_TYPE };
    const oracleData = this.mockWeatherOracle.get(`${claim.region}-${claim.weatherMetric}-${claim.timestamp}`);
    if (oracleData === undefined) return { ok: false, value: ERR_INVALID_WEATHER_DATA };
    const verified = claim.weatherMetric === "rainfall" 
      ? claim.measuredValue <= claim.thresholdValue 
      : claim.measuredValue >= claim.thresholdValue;
    if (verified) {
      claim.status = "paid";
    } else {
      claim.status = "rejected";
    }
    this.state.claims.set(claimId, claim);
    return { ok: true, value: verified };
  }

  disputeClaim(claimId: number, reason: string): Result<boolean> {
    const claim = this.state.claims.get(claimId);
    if (!claim) return { ok: false, value: ERR_CLAIM_NOT_FOUND };
    if (claim.status !== "pending") return { ok: false, value: ERR_INVALID_STATUS };
    if (this.blockHeight >= claim.timestamp + this.state.disputePeriod) return { ok: false, value: ERR_CLAIM_EXPIRED };
    if (this.caller === claim.farmer) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.claimDisputes.set(claimId, {
      disputant: this.caller,
      reason,
      timestamp: this.blockHeight,
      resolved: false,
    });
    return { ok: true, value: true };
  }

  resolveDispute(claimId: number, resolved: boolean): Result<boolean> {
    const dispute = this.state.claimDisputes.get(claimId);
    if (!dispute) return { ok: false, value: ERR_CLAIM_NOT_FOUND };
    if (this.caller !== this.state.admin) return { ok: false, value: ERR_NOT_AUTHORIZED };
    dispute.resolved = resolved;
    this.state.claimDisputes.set(claimId, dispute);
    const claim = this.state.claims.get(claimId)!;
    claim.status = resolved ? "pending" : "rejected";
    this.state.claims.set(claimId, claim);
    return { ok: true, value: true };
  }

  getClaimCount(): Result<number> {
    return { ok: true, value: this.state.nextClaimId };
  }
}

describe("ClaimVerifier", () => {
  let contract: ClaimVerifierMock;

  beforeEach(() => {
    contract = new ClaimVerifierMock();
    contract.reset();
  });

  it("submits a claim successfully", () => {
    contract.setOracleContract("ST2ORACLE");
    const result = contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const claim = contract.state.claims.get(0);
    expect(claim?.policyId).toBe(1);
    expect(claim?.claimedAmount).toBe(1000);
    expect(claim?.eventType).toBe("drought");
    expect(claim?.status).toBe("pending");
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1FARMER", to: "contract" }]);
  });

  it("rejects invalid event type", () => {
    contract.setOracleContract("ST2ORACLE");
    const result = contract.submitClaim(1, 1000, "invalid", "rainfall", 40, 50, "RegionX", "Corn");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_EVENT_TYPE);
  });

  it("rejects claim verification without oracle", () => {
    contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    contract.blockHeight = 144;
    contract.caller = "ST2FAKE";
    const result = contract.verifyClaim(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ORACLE);
  });

  it("disputes a claim successfully", () => {
    contract.setOracleContract("ST2ORACLE");
    contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    contract.caller = "ST3DISPUTANT";
    contract.blockHeight = 100;
    const result = contract.disputeClaim(0, "Invalid data");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const dispute = contract.state.claimDisputes.get(0);
    expect(dispute?.reason).toBe("Invalid data");
    expect(dispute?.resolved).toBe(false);
  });

  it("rejects dispute after period", () => {
    contract.setOracleContract("ST2ORACLE");
    contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    contract.caller = "ST3DISPUTANT";
    contract.blockHeight = 145;
    const result = contract.disputeClaim(0, "Invalid data");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_CLAIM_EXPIRED);
  });

  it("resolves dispute successfully", () => {
    contract.setOracleContract("ST2ORACLE");
    contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    contract.caller = "ST3DISPUTANT";
    contract.disputeClaim(0, "Invalid data");
    contract.caller = "ST1ADMIN";
    const result = contract.resolveDispute(0, true);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const dispute = contract.state.claimDisputes.get(0);
    expect(dispute?.resolved).toBe(true);
    const claim = contract.state.claims.get(0);
    expect(claim?.status).toBe("pending");
  });

  it("rejects resolve by non-admin", () => {
    contract.setOracleContract("ST2ORACLE");
    contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    contract.caller = "ST3DISPUTANT";
    contract.disputeClaim(0, "Invalid data");
    contract.caller = "ST4FAKE";
    const result = contract.resolveDispute(0, true);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("sets verification fee successfully", () => {
    contract.caller = "ST1ADMIN";
    const result = contract.setVerificationFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.verificationFee).toBe(1000);
  });

  it("rejects invalid verification fee", () => {
    contract.caller = "ST1ADMIN";
    const result = contract.setVerificationFee(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_VERIFICATION_FEE);
  });

  it("gets claim count correctly", () => {
    contract.setOracleContract("ST2ORACLE");
    contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    contract.submitClaim(2, 2000, "flood", "rainfall", 100, 80, "RegionY", "Wheat");
    const result = contract.getClaimCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("rejects max claims exceeded", () => {
    contract.setOracleContract("ST2ORACLE");
    contract.state.maxClaims = 1;
    contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    const result = contract.submitClaim(2, 2000, "flood", "rainfall", 100, 80, "RegionY", "Wheat");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_CLAIMS_EXCEEDED);
  });

  it("rejects claim submission by invalid farmer", () => {
    contract.setOracleContract("ST2ORACLE");
    contract.caller = "SP000000000000000000002Q6VF78";
    const result = contract.submitClaim(1, 1000, "drought", "rainfall", 40, 50, "RegionX", "Corn");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_FARMER);
  });
});