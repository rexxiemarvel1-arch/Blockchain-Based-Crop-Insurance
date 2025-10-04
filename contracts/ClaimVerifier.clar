(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-POLICY u101)
(define-constant ERR-INVALID-WEATHER-DATA u102)
(define-constant ERR-CLAIM-ALREADY-EXISTS u103)
(define-constant ERR-CLAIM-NOT-FOUND u104)
(define-constant ERR-INVALID-THRESHOLD u105)
(define-constant ERR-INVALID-AMOUNT u106)
(define-constant ERR-INVALID-TIMESTAMP u107)
(define-constant ERR-ORACLE-NOT-VERIFIED u108)
(define-constant ERR-PAYOUT-FAILED u109)
(define-constant ERR-INVALID-STATUS u110)
(define-constant ERR-INVALID-EVENT-TYPE u111)
(define-constant ERR-INVALID-FARMER u112)
(define-constant ERR-INVALID-ORACLE u113)
(define-constant ERR-CLAIM-EXPIRED u114)
(define-constant ERR-INVALID-METRIC u115)
(define-constant ERR-INVALID-REGION u116)
(define-constant ERR-INVALID-CROP-TYPE u117)
(define-constant ERR-MAX-CLAIMS-EXCEEDED u118)
(define-constant ERR-INVALID-VERIFICATION-FEE u119)
(define-constant ERR-INVALID-DISPUTE_PERIOD u120)

(define-data-var next-claim-id uint u0)
(define-data-var max-claims uint u10000)
(define-data-var verification-fee uint u500)
(define-data-var oracle-contract (optional principal) none)
(define-data-var dispute-period uint u144)
(define-data-var admin principal tx-sender)

(define-map claims
  uint
  {
    policy-id: uint,
    farmer: principal,
    claimed-amount: uint,
    event-type: (string-utf8 50),
    timestamp: uint,
    status: (string-utf8 20),
    weather-metric: (string-utf8 50),
    measured-value: uint,
    threshold-value: uint,
    region: (string-utf8 100),
    crop-type: (string-utf8 50)
  }
)

(define-map claim-disputes
  uint
  {
    disputant: principal,
    reason: (string-utf8 200),
    timestamp: uint,
    resolved: bool
  }
)

(define-read-only (get-claim (id uint))
  (map-get? claims id)
)

(define-read-only (get-claim-dispute (id uint))
  (map-get? claim-disputes id)
)

(define-read-only (get-next-claim-id)
  (var-get next-claim-id)
)

(define-private (validate-policy-id (id uint))
  (if (> id u0)
      (ok true)
      (err ERR-INVALID-POLICY))
)

(define-private (validate-farmer (farmer principal))
  (if (not (is-eq farmer 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-INVALID-FARMER))
)

(define-private (validate-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR-INVALID-AMOUNT))
)

(define-private (validate-event-type (event (string-utf8 50)))
  (if (or (is-eq event "drought") (is-eq event "flood") (is-eq event "storm") (is-eq event "frost"))
      (ok true)
      (err ERR-INVALID-EVENT-TYPE))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-status (status (string-utf8 20)))
  (if (or (is-eq status "pending") (is-eq status "verified") (is-eq status "rejected") (is-eq status "paid"))
      (ok true)
      (err ERR-INVALID-STATUS))
)

(define-private (validate-metric (metric (string-utf8 50)))
  (if (or (is-eq metric "rainfall") (is-eq metric "temperature") (is-eq metric "wind_speed") (is-eq metric "humidity"))
      (ok true)
      (err ERR-INVALID-METRIC))
)

(define-private (validate-threshold (threshold uint))
  (if (> threshold u0)
      (ok true)
      (err ERR-INVALID-THRESHOLD))
)

(define-private (validate-region (region (string-utf8 100)))
  (if (and (> (len region) u0) (<= (len region) u100))
      (ok true)
      (err ERR-INVALID-REGION))
)

(define-private (validate-crop-type (crop (string-utf8 50)))
  (if (and (> (len crop) u0) (<= (len crop) u50))
      (ok true)
      (err ERR-INVALID-CROP-TYPE))
)

(define-private (validate-oracle (oracle principal))
  (if (is-eq oracle (unwrap! (var-get oracle-contract) (err ERR-ORACLE-NOT-VERIFIED)))
      (ok true)
      (err ERR-INVALID-ORACLE))
)

(define-public (set-oracle-contract (contract principal))
  (begin
    (asserts! (is-eq tx-sender (var-get admin)) (err ERR-NOT-AUTHORIZED))
    (var-set oracle-contract (some contract))
    (ok true)
  )
)

(define-public (set-verification-fee (new-fee uint))
  (begin
    (asserts! (is-eq tx-sender (var-get admin)) (err ERR-NOT-AUTHORIZED))
    (asserts! (> new-fee u0) (err ERR-INVALID-VERIFICATION-FEE))
    (var-set verification-fee new-fee)
    (ok true)
  )
)

(define-public (set-dispute-period (new-period uint))
  (begin
    (asserts! (is-eq tx-sender (var-get admin)) (err ERR-NOT-AUTHORIZED))
    (asserts! (> new-period u0) (err ERR-INVALID-DISPUTE_PERIOD))
    (var-set dispute-period new-period)
    (ok true)
  )
)

(define-public (set-max-claims (new-max uint))
  (begin
    (asserts! (is-eq tx-sender (var-get admin)) (err ERR-NOT-AUTHORIZED))
    (asserts! (> new-max u0) (err ERR-MAX-CLAIMS-EXCEEDED))
    (var-set max-claims new-max)
    (ok true)
  )
)

(define-public (submit-claim
  (policy-id uint)
  (claimed-amount uint)
  (event-type (string-utf8 50))
  (weather-metric (string-utf8 50))
  (measured-value uint)
  (threshold-value uint)
  (region (string-utf8 100))
  (crop-type (string-utf8 50))
)
  (let (
        (next-id (var-get next-claim-id))
        (current-max (var-get max-claims))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-CLAIMS-EXCEEDED))
    (try! (validate-policy-id policy-id))
    (try! (validate-farmer tx-sender))
    (try! (validate-amount claimed-amount))
    (try! (validate-event-type event-type))
    (try! (validate-metric weather-metric))
    (try! (validate-threshold threshold-value))
    (try! (validate-region region))
    (try! (validate-crop-type crop-type))
    (try! (stx-transfer? (var-get verification-fee) tx-sender (as-contract tx-sender)))
    (map-set claims next-id
      {
        policy-id: policy-id,
        farmer: tx-sender,
        claimed-amount: claimed-amount,
        event-type: event-type,
        timestamp: block-height,
        status: "pending",
        weather-metric: weather-metric,
        measured-value: measured-value,
        threshold-value: threshold-value,
        region: region,
        crop-type: crop-type
      }
    )
    (var-set next-claim-id (+ next-id u1))
    (print { event: "claim-submitted", id: next-id })
    (ok next-id)
  )
)

(define-public (verify-claim (claim-id uint))
  (let ((claim (map-get? claims claim-id)))
    (match claim
      c
        (begin
          (asserts! (is-eq (get status c) "pending") (err ERR-INVALID-STATUS))
          (try! (validate-oracle contract-caller))
          (asserts! (>= block-height (+ (get timestamp c) (var-get dispute-period))) (err ERR-CLAIM-EXPIRED))
          (let (
                (policy (unwrap! (contract-call? .PolicyCreator get-policy (get policy-id c)) (err ERR-INVALID-POLICY)))
                (oracle-data (unwrap! (contract-call? .WeatherOracle get-weather-data (get region c) (get weather-metric c) (get timestamp c)) (err ERR-INVALID-WEATHER-DATA)))
              )
            (asserts! (is-eq (get event-type c) (get event-type policy)) (err ERR-INVALID-EVENT-TYPE))
            (asserts! (is-eq (get crop-type c) (get crop-type policy)) (err ERR-INVALID-CROP-TYPE))
            (let ((verified (if (is-eq (get weather-metric c) "rainfall")
                                (<= (get measured-value c) (get threshold-value c))
                                (>= (get measured-value c) (get threshold-value c)))))
              (if verified
                  (begin
                    (try! (contract-call? .PayoutDistributor distribute-payout claim-id (get claimed-amount c) (get farmer c)))
                    (map-set claims claim-id (merge c { status: "paid" }))
                    (print { event: "claim-verified-paid", id: claim-id })
                    (ok true)
                  )
                  (begin
                    (map-set claims claim-id (merge c { status: "rejected" }))
                    (print { event: "claim-rejected", id: claim-id })
                    (ok false)
                  )
              )
            )
          )
        )
      (err ERR-CLAIM-NOT-FOUND)
    )
  )
)

(define-public (dispute-claim (claim-id uint) (reason (string-utf8 200)))
  (let ((claim (map-get? claims claim-id)))
    (match claim
      c
        (begin
          (asserts! (is-eq (get status c) "pending") (err ERR-INVALID-STATUS))
          (asserts! (< block-height (+ (get timestamp c) (var-get dispute-period))) (err ERR-CLAIM-EXPIRED))
          (asserts! (not (is-eq tx-sender (get farmer c))) (err ERR-NOT-AUTHORIZED))
          (map-set claim-disputes claim-id
            {
              disputant: tx-sender,
              reason: reason,
              timestamp: block-height,
              resolved: false
            }
          )
          (print { event: "claim-disputed", id: claim-id })
          (ok true)
        )
      (err ERR-CLAIM-NOT-FOUND)
    )
  )
)

(define-public (resolve-dispute (claim-id uint) (resolved bool))
  (let ((dispute (map-get? claim-disputes claim-id)))
    (match dispute
      d
        (begin
          (asserts! (is-eq tx-sender (var-get admin)) (err ERR-NOT-AUTHORIZED))
          (map-set claim-disputes claim-id (merge d { resolved: resolved }))
          (if resolved
              (map-set claims claim-id (merge (unwrap! (map-get? claims claim-id) (err ERR-CLAIM-NOT-FOUND)) { status: "pending" }))
              (map-set claims claim-id (merge (unwrap! (map-get? claims claim-id) (err ERR-CLAIM-NOT-FOUND)) { status: "rejected" })))
          (print { event: "dispute-resolved", id: claim-id, resolved: resolved })
          (ok true)
        )
      (err ERR-CLAIM-NOT-FOUND)
    )
  )
)

(define-public (get-claim-count)
  (ok (var-get next-claim-id))
)