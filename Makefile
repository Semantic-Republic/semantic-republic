.PHONY: record-explorer wallet-sdk demo-e2e fixtures check deps fmt build test conformance ensure-forge-std enrollment heartbeat parked maci ceremony-test circuits-test
check: deps fmt build test conformance
ensure-forge-std:
	@test -f contracts/lib/forge-std/src/Test.sol || \
	  git clone --depth 1 --branch v1.17.0 https://github.com/foundry-rs/forge-std.git contracts/lib/forge-std
deps: ensure-forge-std
	cd contracts && npm ci --silent
fmt:
	cd contracts && forge fmt --check
	cd conformance && forge fmt --check
build:
	cd contracts && forge build --sizes
test:
	cd contracts && forge test -vvv
conformance: ensure-forge-std
	python3 conformance/check_mapping.py
	python3 conformance/check_core_fixity.py
	python3 tools/launch_checklist_verify.py --self-test
	python3 tools/seat_inactivity_check.py --self-test
	python3 tools/founder_sunset_check.py --self-test
	python3 conformance/frontend/check_frontend_manifest.py --self-test
	cd conformance && forge test -vv
fixtures:
	cd circuits/fixtures-gen && npm ci --silent && node gen.mjs
enrollment:
	cd circuits/enrollment && npm ci --silent && circom src/enrollment.circom --r1cs --wasm -l node_modules -l node_modules/circomlib/circuits -o build \
	 && npx snarkjs groth16 setup build/enrollment.r1cs $${PTAU:-$$HOME/cache/ptau/pot15.ptau} build/e0.zkey \
	 && npx snarkjs zkey contribute build/e0.zkey build/enrollment.zkey --name=test-only -e=sr-test-only-entropy \
	 && npx snarkjs zkey export verificationkey build/enrollment.zkey build/vkey.json && node gen.mjs
record-explorer:
	cd apps/record-explorer && npm ci --silent && npm test
heartbeat:
	cd circuits/heartbeat && npm ci --silent && mkdir -p build && circom src/heartbeat.circom --r1cs --wasm -l node_modules -l node_modules/circomlib/circuits -o build \
	 && npx snarkjs groth16 setup build/heartbeat.r1cs $${PTAU:-$$HOME/cache/ptau/pot16.ptau} build/h0.zkey \
	 && npx snarkjs zkey contribute build/h0.zkey build/heartbeat.zkey --name=test-only -e=sr-heartbeat-test-only-entropy \
	 && npx snarkjs zkey export verificationkey build/heartbeat.zkey build/vkey.json && node gen.mjs
parked:
	cd circuits/parked && npm ci --silent && mkdir -p build && circom src/parked.circom --r1cs --wasm -l node_modules -l node_modules/circomlib/circuits -o build \
	 && npx snarkjs groth16 setup build/parked.r1cs $${PTAU:-$$HOME/cache/ptau/pot13.ptau} build/p0.zkey \
	 && npx snarkjs zkey contribute build/p0.zkey build/parked.zkey --name=test-only -e=sr-parked-test-only-entropy \
	 && npx snarkjs zkey export verificationkey build/parked.zkey build/vkey.json && node gen.mjs
maci:
	cd circuits/maci && npm ci --silent && node gen-fixture.mjs
ceremony-test:
	cd circuits/ceremony && npm ci --silent && npm test
circuits-test:
	cd circuits/enrollment && npm ci --silent && npm test
	cd circuits/heartbeat && npm ci --silent && npm test
	cd circuits/parked && npm ci --silent && npm test
	cd circuits/maci && npm ci --silent && npm test
	$(MAKE) ceremony-test
wallet-sdk:
	cd apps/record-explorer && npm ci --silent && npm run build
	cd wallet-sdk && npm ci --silent && npm test
demo-e2e:
	cd apps/record-explorer && npm ci --silent && npm run build
	cd wallet-sdk && npm ci --silent && npm run demo:e2e
